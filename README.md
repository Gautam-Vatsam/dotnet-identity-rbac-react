# .NET Identity, BFF Authentication and Dynamic RBAC

A portfolio reference project demonstrating ASP.NET Core Identity, an HttpOnly-cookie BFF session, server-side session revocation, CSRF protection, and CRM-style database-driven role/module/screen/permission authorization with a React + TypeScript admin UI.

Portfolio sample, not an audited identity provider. It is intentionally single-tenant and uses a seeded development administrator only when explicitly configured. For production, integrate a trusted OpenID Connect provider, enforce HTTPS, configure distributed data protection, review password/lockout policies, and complete the security checklist.

## Architecture

- ASP.NET Core 8 Web API + ASP.NET Core Identity + EF Core SQL Server.
- React 18 + TypeScript + Vite.
- HttpOnly, Secure, SameSite cookie-based BFF session. JavaScript never receives access or refresh tokens.
- ASP.NET Core antiforgery token on unsafe requests.
- Server-side session records with per-session revocation.
- Database-driven permissions: User → Role → Module → Screen → Permission.
- Policy provider and authorization handler resolve permissions from SQL on the server.
- UI permissions are for presentation only; API authorization is authoritative.

## Run locally

Requirements: .NET 8 SDK, Node.js 20+, SQL Server (or Docker).

1. Copy src/Identity.Api/appsettings.Development.example.json to appsettings.Development.json (ignored by Git), set the SQL connection, and provide a development admin password via environment variable DEMO_ADMIN_PASSWORD.
2. Run the API:

    dotnet restore IdentityPlatform.sln
    dotnet run --project src/Identity.Api

3. In another terminal:

    cd frontend
    npm install
    npm run dev

4. Open the Vite URL, normally http://localhost:5173. The Vite dev server proxies /api to the API at http://localhost:5080.

The database is created with EnsureCreated for the local demonstration. Before production, replace that with reviewed EF Core migrations and a controlled migration pipeline.

## Demo account

Configure DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD environment variables before the first API start. There is no committed default password. The initializer creates a SuperAdmin role and assigns the configured account all seeded permissions.

## Security design

- Authentication cookie is HttpOnly, Secure in non-development, SameSite=Lax, with a bounded lifetime.
- Authentication ticket contains identity/session claims only; no provider access token or refresh token is returned to React.
- sid is checked against the server-side session table on every cookie validation, allowing individual session revocation.
- Antiforgery tokens are returned to the SPA and held in memory; they are not authentication credentials.
- Password changes, user disablement, and global logout should invalidate the Identity security stamp.
- Dynamic permission policies follow Permission:Module.Screen.Action.
- Never trust frontend route guards, hidden buttons, role names from client input, or tenant IDs from an unauthenticated header.

## Main routes

| Route | Purpose |
|---|---|
| GET /api/security/csrf | Issue antiforgery request token |
| POST /api/auth/login | Authenticate and set HttpOnly cookie |
| POST /api/auth/logout | Revoke current server-side session |
| GET /api/auth/me | Current user + permission codes |
| GET /api/admin/users | List users (permission protected) |
| GET /api/admin/roles | Roles and permissions |
| PUT /api/admin/roles/{id}/permissions | Replace role permission grants |
| GET /health | Health probe |

## Important production work

- Configure a trusted OIDC provider with Authorization Code + PKCE at the BFF boundary. Keep confidential-client tokens in a server-side token store; do not put bearer or refresh tokens in browser storage.
- Persist and share ASP.NET Core Data Protection keys across instances; protect the key ring with Key Vault/Blob Storage.
- Use HTTPS only, restrictive CORS, CSP, secure cookie settings, rate limiting and account lockout.
- Add email confirmation, password reset, MFA, breach-password checks and identity lifecycle processes.
- Add tenant membership to the authenticated principal and enforce tenant scoping in queries. A tenant header is never authorization.
- Use EF Core migrations, integration tests, audit retention and operational alerting.
- Validate user and role administration against a least-privilege model.

## CI

GitHub Actions restores and builds the .NET solution and runs the TypeScript build.
