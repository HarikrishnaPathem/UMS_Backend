import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../database/client.js";
import {
  challenges,
  users,
} from "../../database/schema/auth.schema.js";

export async function findUserByEmail(email: string) {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  return user;
}

type GeneratedOtp = {
  code: string;
  secret: string;
};

type CreateOtpChallengeResult =
  | { kind: "inactive" }
  | { kind: "cooldown"; challengeId: string }
  | { kind: "created"; challengeId: string; otp: string };

export async function createOtpChallenge(
  userId: string,
  cooldownMs: number,
  expiresAt: Date,
  generateOtp: () => GeneratedOtp,
): Promise<CreateOtpChallengeResult> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);

    const [activeUser] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.active, true)))
      .for("update");

    if (!activeUser) return { kind: "inactive" };

    const [lastChallenge] = await tx
      .select()
      .from(challenges)
      .where(and(eq(challenges.userId, userId), eq(challenges.kind, "otp")))
      .orderBy(desc(challenges.createdAt))
      .limit(1);

    if (
      lastChallenge &&
      Date.now() - lastChallenge.createdAt.getTime() < cooldownMs
    ) {
      return { kind: "cooldown", challengeId: lastChallenge.id };
    }

    await tx
      .update(challenges)
      .set({ used: true })
      .where(and(eq(challenges.userId, userId), eq(challenges.kind, "otp")));

    const otp = generateOtp();
    const [challenge] = await tx
      .insert(challenges)
      .values({
        userId,
        kind: "otp",
        secret: otp.secret,
        expiresAt,
      })
      .returning({ id: challenges.id });

    if (!challenge) throw new Error("OTP challenge creation failed");

    return { kind: "created", challengeId: challenge.id, otp: otp.code };
  });
}

export async function invalidateOtpChallenge(challengeId: string): Promise<void> {
  await db
    .update(challenges)
    .set({ used: true })
    .where(eq(challenges.id, challengeId));
}
