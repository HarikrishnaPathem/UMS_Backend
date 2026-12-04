# Authentication and database setup

## Initial super-admin

The current authentication schema uses email OTP and does not contain a
password column. The auth seed therefore creates an active user and grants the
configured role; it does not create or log a password.

Set these variables in the environment used to run the seed:

- `SUPER_ADMIN_EMAIL` (required; normalized to lowercase)
- `SUPER_ADMIN_NAME` (required)
- `SUPER_ADMIN_ROLE` (optional; defaults to `SUPER_ADMIN`)

Run the idempotent auth seed with:

```powershell
npm run db:seed:auth
```

In production, explicitly set `ALLOW_SUPER_ADMIN_SEED=true` for that process.
The seed serializes concurrent runs and avoids duplicate user-role assignments.
Do not commit credentials in `.env`; use the deployment platform's secret
configuration.

## Migrations

The project uses the existing Drizzle PostgreSQL configuration and migrations:

```powershell
npm run db:generate
npm run db:migrate
```

Review generated SQL before applying it. `db:generate` creates a migration and
is not a read-only schema validation command.

## Required runtime configuration

At minimum, configure `DATABASE_URL`, `FRONTEND_URL`, `AUTH_JWT_SECRET`, and
`AUTH_OTP_SECRET`. JWT and OTP secrets must each be at least 32 characters.
`AUTH_EMAIL_PROVIDER` defaults to `mock` for local development. Mock delivery
is rejected outside development.

## Resend email delivery

For Render Free, set `AUTH_EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and
`RESEND_FROM` in the Render environment. Create the API key in Resend and
verify the sender domain in Resend before using a sender address on that
domain. Do not put a real key in `.env.example` or commit it to source control.

Resend sends through its HTTPS API, so this mode does not require outbound SMTP
ports 465 or 587. Application email content and OTP delivery use the same
service interface.

Run the mocked email tests locally with `npm test`; they do not contact Resend.
For a live Render check, set the three Resend variables in the Render
environment, deploy, and request an OTP for an active test account through
`POST /api/v1/auth/otp/send`. Confirm delivery in Resend's dashboard. The
application logs provider diagnostics and message IDs, not OTP values or email
contents.

## Restoring SMTP later

The Nodemailer transporter and SMTP variables are retained. To restore Gmail
SMTP, set `AUTH_EMAIL_PROVIDER=smtp` and configure `SMTP_HOST`, `SMTP_PORT`,
`SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM`. SMTP transport creation and
verification are disabled in Resend and mock modes. `AUTH_EMAIL_MODE` remains a
legacy fallback only when `AUTH_EMAIL_PROVIDER` is not set.

Configure `AUTH_RP_ID` and `AUTH_ORIGIN` for the deployed passkey origin.
