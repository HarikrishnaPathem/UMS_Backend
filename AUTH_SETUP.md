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
When `AUTH_EMAIL_MODE=smtp`, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, and `SMTP_FROM`. Configure `AUTH_RP_ID` and `AUTH_ORIGIN` for
the deployed passkey origin.
