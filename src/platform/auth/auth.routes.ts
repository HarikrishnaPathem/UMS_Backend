import { Router, type Request } from "express";
import {
  randomUUID,
  randomBytes,
  randomInt,
  createHash,
  createHmac,
  timingSafeEqual,
} from "node:crypto";
import { and, eq, gt, desc, sql, asc } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { sendOtpEmail } from "../notifications/services/email.service.js";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { db } from "../../database/client.js";
import {
  users,
  roles,
  assignments,
  sessions,
  refreshTokens,
  challenges,
  passkeys,
  rolePermissions,
} from "../../database/schema/auth.schema.js";
import { AppError } from "../../shared/errors/app-error.js";
import { authConfig as c } from "./auth.config.js";
import {
  ROLE_CATEGORY_DETAILS,
  type RoleCategory,
} from "../authorization/constants/role-categories.js";
export const authRouter = Router();
authRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
const fail = (status: number, code: string, message: string): never => {
  throw new AppError(status, code, message);
};
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const mac = (s: string) =>
  createHmac("sha256", c.AUTH_OTP_SECRET).update(s).digest("hex");
const future = (seconds: number) => new Date(Date.now() + seconds * 1000);
const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
const idSchema = z.string().uuid();
const ok = (data: unknown) => ({ success: true, data });
const limiter = rateLimit({
  windowMs: 60000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler: (_req, res) => {
    res
      .status(429)
      .json({
        success: false,
        error: { code: "RATE_LIMIT", message: "Try again later" },
      });
  },
});
async function getRoles(userId: string) {
  return db
    .select({
      assignmentId: assignments.id,
      roleId: roles.id,
      code: roles.code,
      name: roles.name,
      category: roles.category,
      description: roles.description,
      sortOrder: roles.sortOrder,
      isSystemRole: roles.isSystemRole,
      scope: assignments.scope,
      scopeId: assignments.scopeId,
    })
    .from(assignments)
    .innerJoin(roles, eq(assignments.roleId, roles.id))
    .where(
      and(
        eq(assignments.userId, userId),
        eq(assignments.active, true),
        eq(roles.isActive, true),
      ),
    )
    .orderBy(asc(roles.category), asc(roles.sortOrder), asc(roles.name));
}
type AssignedRole = Awaited<ReturnType<typeof getRoles>>[number];
async function getAvailableRoles(assignedRoles: AssignedRole[]) {
  const isSuperAdmin = assignedRoles.some(
    (role) =>
      role.code === "SUPER_ADMIN" &&
      role.scope === "organisation" &&
      role.scopeId === null,
  );
  if (isSuperAdmin) {
    return db
      .select({
        id: roles.id,
        code: roles.code,
        name: roles.name,
        category: roles.category,
        description: roles.description,
        sortOrder: roles.sortOrder,
        isSystemRole: roles.isSystemRole,
      })
      .from(roles)
      .where(eq(roles.isActive, true))
      .orderBy(asc(roles.category), asc(roles.sortOrder), asc(roles.name));
  }
  const uniqueRoles = new Map(
    assignedRoles.map((role) => [
      role.roleId,
      {
        id: role.roleId,
        code: role.code,
        name: role.name,
        category: role.category,
        description: role.description,
        sortOrder: role.sortOrder,
        isSystemRole: role.isSystemRole,
      },
    ]),
  );
  return Array.from(uniqueRoles.values());
}
function getRoleCategories(
  availableRoles: Awaited<ReturnType<typeof getAvailableRoles>>,
) {
  const groupedRoles = new Map<string, typeof availableRoles>();
  for (const role of availableRoles) {
    const existing = groupedRoles.get(role.category) ?? [];
    groupedRoles.set(role.category, [...existing, role]);
  }
  return Array.from(groupedRoles.entries())
    .map(([code, categoryRoles]) => {
      const details = Object.hasOwn(ROLE_CATEGORY_DETAILS, code)
        ? ROLE_CATEGORY_DETAILS[code as RoleCategory]
        : undefined;
      return {
        code,
        name: details?.name ?? code.replace(/_/g, " "),
        description: details?.description ?? "",
        sortOrder: details?.sortOrder ?? 999,
        roleCount: categoryRoles.length,
        roles: categoryRoles,
      };
    })
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
}
async function getRoleData(userId: string) {
  const assignedRoles = await getRoles(userId);
  const availableRoles = await getAvailableRoles(assignedRoles);
  return {
    roles: assignedRoles,
    availableRoles,
    roleCategories: getRoleCategories(availableRoles),
  };
}
// JWT and session helpers
function access(userId: string, sid: string) {
  return jwt.sign({ sid }, c.AUTH_JWT_SECRET, {
    subject: userId,
    issuer: "ums",
    audience: "ums-api",
    expiresIn: 900,
    algorithm: "HS256",
  });
}
async function login(userId: string) {
  const roleData = await getRoleData(userId);
  if (!roleData.roles.length) return fail(403, "NO_ROLES", "No active role");
  const token = randomBytes(48).toString("base64url");
  const session = await db.transaction(async (tx) => {
    const [s] = await tx
      .insert(sessions)
      .values({
        userId,
        assignmentId:
          roleData.roles.length === 1 ? roleData.roles[0]!.assignmentId : null,
        expiresAt: future(604800),
      })
      .returning();
    if (!s) throw new Error("Session creation failed");
    await tx
      .insert(refreshTokens)
      .values({ hash: hash(token), sessionId: s.id });
    return s;
  });
  return {
    accessToken: access(userId, session.id),
    refreshToken: token,
    expiresIn: 900,
    refreshExpiresIn: 604800,
    tokenType: "Bearer",
    ...roleData,
    activeAssignmentId: session.assignmentId,
  };
}
export async function authenticate(req: Request) {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return fail(401, "UNAUTHORIZED", "Authentication required");
  let claims: jwt.JwtPayload;
  try {
    const decoded = jwt.verify(token, c.AUTH_JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "ums",
      audience: "ums-api",
    });
    if (typeof decoded === "string") throw new Error();
    claims = decoded;
  } catch {
    return fail(401, "INVALID_TOKEN", "Invalid or expired token");
  }
  const [s] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.id, String(claims.sid)),
        eq(users.id, String(claims.sub)),
        eq(users.active, true),
        eq(sessions.revoked, false),
        gt(sessions.expiresAt, new Date()),
      ),
    );
  if (!s) return fail(401, "INVALID_SESSION", "Session expired or revoked");
  return s;
}
authRouter.post("/otp/send", limiter, async (req, res) => {
  const email = emailSchema.parse(req.body.email);
  const [u] = await db
    .select()
    .from(users)
    .where(and(eq(users.email, email), eq(users.active, true)));
  const otp = randomInt(1000000).toString().padStart(6, "0");
  const challenge = await db.transaction(async (tx) => {
    if (u) {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${u.id}))`);
      const [last] = await tx
        .select()
        .from(challenges)
        .where(and(eq(challenges.userId, u.id), eq(challenges.kind, "otp")))
        .orderBy(desc(challenges.createdAt))
        .limit(1);
      if (last && Date.now() - last.createdAt.getTime() < 50000) return null;
      await tx
        .update(challenges)
        .set({ used: true })
        .where(and(eq(challenges.userId, u.id), eq(challenges.kind, "otp")));
    }
    const [row] = await tx
      .insert(challenges)
      .values({
        userId: u?.id,
        kind: "otp",
        secret: mac(otp),
        expiresAt: future(300),
      })
      .returning();
    return row;
  });
  if (challenge && u) {
    await sendOtpEmail(u.email, otp);
  }
  res.json(
    ok({
      challengeId: challenge?.id ?? randomUUID(),
      expiresIn: 300,
      resendAfter: 50,
      message: "If eligible, a code will be sent.",
    }),
  );
});
authRouter.post("/otp/verify", limiter, async (req, res) => {
  const body = z
    .object({ challengeId: idSchema, otp: z.string().regex(/^\d{6}$/) })
    .parse(req.body);
  const userId = await db.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(challenges)
      .where(eq(challenges.id, body.challengeId))
      .for("update");
    if (
      !row ||
      row.kind !== "otp" ||
      row.used ||
      row.attempts >= 5 ||
      row.expiresAt <= new Date()
    )
      return null;
    const valid = timingSafeEqual(
      Buffer.from(row.secret),
      Buffer.from(mac(body.otp)),
    );
    await tx
      .update(challenges)
      .set({ attempts: row.attempts + 1, used: valid || row.attempts >= 4 })
      .where(eq(challenges.id, row.id));
    return valid ? row.userId : null;
  });
  if (!userId) return fail(401, "INVALID_OTP", "Invalid or expired code");
  const [u] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), eq(users.active, true)));
  if (!u) return fail(401, "INVALID_OTP", "Invalid or expired code");
  res.json(ok(await login(u.id)));
});
authRouter.post("/refresh", limiter, async (req, res) => {
  const raw = z.string().min(40).max(200).parse(req.body.refreshToken);
  const token = randomBytes(48).toString("base64url");
  const result = await db.transaction(async (tx) => {
    const [r] = await tx
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.hash, hash(raw)))
      .for("update");
    if (!r) return null;
    const [s] = await tx
      .select()
      .from(sessions)
      .where(eq(sessions.id, r.sessionId))
      .for("update");
    if (!s || s.revoked || s.expiresAt <= new Date()) return null;
    if (r.used) {
      await tx
        .update(sessions)
        .set({ revoked: true })
        .where(eq(sessions.id, s.id));
      return null;
    }
    const [u] = await tx
      .select()
      .from(users)
      .where(and(eq(users.id, s.userId), eq(users.active, true)));
    if (!u) return null;
    await tx
      .update(refreshTokens)
      .set({ used: true })
      .where(eq(refreshTokens.hash, r.hash));
    await tx
      .insert(refreshTokens)
      .values({ hash: hash(token), sessionId: s.id });
    return s;
  });
  if (!result) return fail(401, "INVALID_REFRESH", "Login again");
  res.json(
    ok({
      accessToken: access(result.userId, result.id),
      refreshToken: token,
      expiresIn: 900,
      refreshExpiresIn: Math.max(
        0,
        Math.floor((result.expiresAt.getTime() - Date.now()) / 1000),
      ),
      tokenType: "Bearer",
    }),
  );
});
authRouter.get("/me", async (req, res) => {
  const { session, user } = await authenticate(req);
  const roleData = await getRoleData(user.id);
  res.json(ok({ user, ...roleData, activeAssignmentId: session.assignmentId }));
});
authRouter.post("/select-role", async (req, res) => {
  const { user, session } = await authenticate(req);
  const id = idSchema.parse(req.body.assignmentId);
  if (!(await getRoles(user.id)).some((r) => r.assignmentId === id))
    return fail(403, "FORBIDDEN", "Role not assigned");
  await db
    .update(sessions)
    .set({ assignmentId: id })
    .where(eq(sessions.id, session.id));
  res.json(
    ok({
      activeAssignmentId: id,
      accessToken: access(user.id, session.id),
      expiresIn: 900,
    }),
  );
});
authRouter.post("/logout", async (req, res) => {
  const { session } = await authenticate(req);
  await db
    .update(sessions)
    .set({ revoked: true })
    .where(eq(sessions.id, session.id));
  res.json(ok({ message: "Logged out" }));
});
authRouter.post("/logout-all", async (req, res) => {
  const { user } = await authenticate(req);
  await db
    .update(sessions)
    .set({ revoked: true })
    .where(eq(sessions.userId, user.id));
  res.json(ok({ message: "All sessions revoked" }));
});
export async function accessContext(req: Request, permission: string) {
  const { user, session } = await authenticate(req);
  if (!session.assignmentId) return fail(403, "ROLE_REQUIRED", "Select a role");
  const [a] = await db
    .select()
    .from(assignments)
    .where(
      and(
        eq(assignments.id, session.assignmentId),
        eq(assignments.userId, user.id),
        eq(assignments.active, true),
      ),
    );
  if (!a) return fail(403, "FORBIDDEN", "Role unavailable");
  const [activeRole] = await db
    .select({ id: roles.id })
    .from(roles)
    .where(and(eq(roles.id, a.roleId), eq(roles.isActive, true)))
    .limit(1);
  if (!activeRole)
    return fail(403, "ROLE_INACTIVE", "The selected role is inactive");
  const grants = await db
    .select()
    .from(rolePermissions)
    .where(eq(rolePermissions.roleId, a.roleId));
  if (!grants.some((g) => g.permission === permission || g.permission === "*"))
    return fail(403, "FORBIDDEN", "Permission denied");
  return {
    userId: user.id,
    assignmentId: a.id,
    scope: a.scope,
    scopeId: a.scopeId,
  };
}
async function consume(id: string, kind: string, userId: string | null) {
  return db.transaction(async (tx) => {
    const [r] = await tx
      .select()
      .from(challenges)
      .where(eq(challenges.id, id))
      .for("update");
    if (
      !r ||
      r.kind !== kind ||
      r.used ||
      r.expiresAt <= new Date() ||
      r.userId !== userId
    )
      return fail(400, "INVALID_CHALLENGE", "Challenge expired or invalid");
    await tx
      .update(challenges)
      .set({ used: true })
      .where(eq(challenges.id, id));
    return r.secret;
  });
}
authRouter.post("/passkeys/register/options", limiter, async (req, res) => {
  const { user } = await authenticate(req);
  const existing = await db
    .select()
    .from(passkeys)
    .where(eq(passkeys.userId, user.id));
  const options = await generateRegistrationOptions({
    rpName: "UMS",
    rpID: c.AUTH_RP_ID,
    userName: user.email,
    userDisplayName: user.name,
    userID: Buffer.from(user.id),
    attestationType: "none",
    excludeCredentials: existing.map((p) => ({ id: p.id })),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
  });
  const [row] = await db
    .insert(challenges)
    .values({
      kind: "register",
      userId: user.id,
      secret: options.challenge,
      expiresAt: future(300),
    })
    .returning();
  res.json(ok({ challengeId: row!.id, options }));
});
authRouter.post("/passkeys/register/verify", limiter, async (req, res) => {
  const { user } = await authenticate(req);
  const body = z
    .object({
      challengeId: idSchema,
      name: z.string().trim().min(1).max(100),
      response: z.custom<
        Parameters<typeof verifyRegistrationResponse>[0]["response"]
      >((v) => !!v && typeof v === "object"),
    })
    .parse(req.body);
  const challenge = await consume(body.challengeId, "register", user.id);
  const result = await verifyRegistrationResponse({
    response: body.response,
    expectedChallenge: challenge,
    expectedOrigin: c.AUTH_ORIGIN,
    expectedRPID: c.AUTH_RP_ID,
    requireUserVerification: true,
  }).catch(() => fail(400, "PASSKEY_INVALID", "Passkey verification failed"));
  if (!result.verified || !result.registrationInfo)
    return fail(400, "PASSKEY_INVALID", "Passkey verification failed");
  const credential = result.registrationInfo.credential;
  await db
    .insert(passkeys)
    .values({
      id: credential.id,
      userId: user.id,
      publicKey: Buffer.from(credential.publicKey).toString("base64url"),
      counter: credential.counter,
      name: body.name,
    });
  res.status(201).json(ok({ id: credential.id, name: body.name }));
});
authRouter.post("/passkeys/login/options", limiter, async (_req, res) => {
  const options = await generateAuthenticationOptions({
    rpID: c.AUTH_RP_ID,
    userVerification: "required",
  });
  const [row] = await db
    .insert(challenges)
    .values({
      kind: "login",
      secret: options.challenge,
      expiresAt: future(300),
    })
    .returning();
  res.json(ok({ challengeId: row!.id, options }));
});
authRouter.post("/passkeys/login/verify", limiter, async (req, res) => {
  const body = z
    .object({
      challengeId: idSchema,
      response: z.custom<
        Parameters<typeof verifyAuthenticationResponse>[0]["response"]
      >((v) => !!v && typeof v === "object"),
    })
    .parse(req.body);
  const challenge = await consume(body.challengeId, "login", null);
  const userId = await db.transaction(async (tx) => {
    const [p] = await tx
      .select()
      .from(passkeys)
      .where(eq(passkeys.id, body.response.id))
      .for("update");
    if (!p) return fail(401, "PASSKEY_INVALID", "Passkey verification failed");
    const result = await verifyAuthenticationResponse({
      response: body.response,
      expectedChallenge: challenge,
      expectedOrigin: c.AUTH_ORIGIN,
      expectedRPID: c.AUTH_RP_ID,
      requireUserVerification: true,
      credential: {
        id: p.id,
        publicKey: Buffer.from(p.publicKey, "base64url"),
        counter: p.counter,
      },
    }).catch(() => fail(401, "PASSKEY_INVALID", "Passkey verification failed"));
    if (!result.verified)
      return fail(401, "PASSKEY_INVALID", "Passkey verification failed");
    await tx
      .update(passkeys)
      .set({ counter: result.authenticationInfo.newCounter })
      .where(eq(passkeys.id, p.id));
    return p.userId;
  });
  const [u] = await db
    .select()
    .from(users)
    .where(and(eq(users.id, userId), eq(users.active, true)));
  if (!u) return fail(401, "PASSKEY_INVALID", "Passkey verification failed");
  res.json(ok(await login(u.id)));
});
authRouter.get("/passkeys", async (req, res) => {
  const { user } = await authenticate(req);
  res.json(
    ok(
      await db
        .select({
          id: passkeys.id,
          name: passkeys.name,
          createdAt: passkeys.createdAt,
        })
        .from(passkeys)
        .where(eq(passkeys.userId, user.id)),
    ),
  );
});
authRouter.delete("/passkeys/:id", async (req, res) => {
  const { user } = await authenticate(req);
  await db
    .delete(passkeys)
    .where(
      and(eq(passkeys.userId, user.id), eq(passkeys.id, String(req.params.id))),
    );
  res.json(ok({ message: "Passkey removed" }));
});
authRouter.get("/role-categories", async (req, res) => {
  const { user } = await authenticate(req);
  const categories = (await getRoleData(user.id)).roleCategories;
  res.json({
    success: true,
    data: {
      totalCategories: categories.length,
      totalRoles: categories.reduce(
        (total, category) => total + category.roleCount,
        0,
      ),
      categories: categories.map(({ roles: _roles, ...category }) => category),
    },
  });
});
authRouter.get("/role-categories/:categoryCode/roles", async (req, res) => {
  const { user } = await authenticate(req);
  const categoryCode = String(req.params.categoryCode).trim().toUpperCase();
  const categories = (await getRoleData(user.id)).roleCategories;
  const selectedCategory = categories.find(
    (category) => category.code === categoryCode,
  );
  if (!selectedCategory) {
    throw new AppError(
      404,
      "ROLE_CATEGORY_NOT_FOUND",
      "Role category is not available",
    );
  }
  res.json({
    success: true,
    data: selectedCategory,
  });
});
