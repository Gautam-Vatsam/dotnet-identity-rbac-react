# .NET Identity, BFF Authentication and Dynamic RBAC

A portfolio reference project demonstrating ASP.NET Core Identity, an HttpOnly-cookie BFF session, server-side session revocation, CSRF protection, and CRM-style database-driven role/module/screen/permission authorization with a React + TypeScript admin UI.

> Portfolio sample, not an audited identity provider. It is intentionally single-tenant. For production, integrate a trusted OpenID Connect provider, enforce HTTPS, configure distributed Data Protection, review password/lockout policies, and complete the security checklist.

## Architecture

- ASP.NET Core 8 Web API + ASP.NET Core Identity + EF Core SQL Server.
- React 18 + TypeScript + Vite.
- HttpOnly, Secure, SameSite cookie-based BFF session. JavaScript never receives access or refresh tokens.
- ASP.NET Core antiforgery token on unsafe requests.
- Server-side session records with idle/absolute expiry and per-session revocation.
- Database-driven permissions: User → Role → Module → Screen → Permission.
- Dynamic policy provider resolves permission codes from SQL on the server.
- UI permission checks only control presentation; API authorization is authoritative.

## Run locally

Requirements: .NET 8 SDK, Node.js 20+, Docker Desktop.

1. Start SQL Server: docker compose up -d sql.
2. Copy src/Identity.Api/appsettings.Development.example.json to src/Identity.Api/appsettings.Development.json if you need to override the local SQL settings. The example password matches the compose file and is for local development only.
3. Set a local admin account. Example in Bash:

    export DEMO_ADMIN_EMAIL=admin@example.test
    export DEMO_ADMIN_PASSWORD='Use-A-Unique-Local-Password-123!'

   Do not commit these values.
4. Run the API:

    dotnet restore IdentityPlatform.sln
    dotnet run --project src/Identity.Api

5. In another terminal:

    cd frontend
    npm install
    npm run dev

6. Open http://localhost:5173. Vite proxies /api requests to http://localhost:5080.

The database is created with EnsureCreated for the local demonstration. Before deployment, replace this with reviewed EF Core migrations and a controlled migration pipeline.

## Demo account

There is no committed default account or password. Configure DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD before the first API start. The initializer creates a SuperAdmin role and assigns the configured demo account all seeded permissions.

## Token and session design

- The browser receives only a protected HttpOnly authentication cookie.
- There is no JWT access token or refresh token exposed to React, localStorage or sessionStorage.
- The authentication ticket contains identity and session claims only.
- The sid claim is checked against the server-side session registry on cookie validation.
- Idle timeout is 30 minutes and absolute session lifetime is 8 hours. Individual sessions can be revoked by an administrator.
- Antiforgery request tokens are returned to the SPA and held in memory; they are not authentication credentials.
- Role and permission decisions are resolved from SQL on the server on each protected request.

For an external OIDC provider, use Authorization Code + PKCE at the BFF boundary. Keep confidential-client access/refresh tokens in a server-side token store and never return them to the SPA. Rotate refresh tokens according to the identity provider's protocol and revoke server-side sessions on logout.

## Main API routes

| Route | Purpose |
|---|---|
| GET /api/security/csrf | Issue antiforgery request token |
| POST /api/auth/login | Authenticate and set HttpOnly cookie |
| POST /api/auth/logout | Revoke current server-side session |
| GET /api/auth/me | Current user and permission codes |
| GET /api/admin/users | List users (permission protected) |
| GET /api/admin/roles | Roles and permission catalogue |
| PUT /api/admin/roles/{id}/permissions | Replace role permission grants |
| GET /api/admin/sessions | View sessions (permission protected) |
| DELETE /api/admin/sessions/{id} | Revoke a session |
| GET /health | Health probe |

## Production hardening

- Configure a trusted OIDC provider with Authorization Code + PKCE and a server-side token/session store.
- Persist and share ASP.NET Core Data Protection keys across instances; protect the key ring with Azure Key Vault/Blob Storage.
- Use HTTPS only, restrictive CORS, CSP, secure cookie settings, rate limiting and account lockout.
- Add email confirmation, password reset, MFA, breach-password checks and identity lifecycle processes.
- Add tenant membership to the authenticated principal and enforce tenant scoping in queries. A tenant header is never authorization.
- Use EF Core migrations, integration tests, audit retention and operational alerting.
- The development seed password must never be used in a deployed environment.

## CI

GitHub Actions restores and builds the .NET solution and runs the TypeScript production build.
