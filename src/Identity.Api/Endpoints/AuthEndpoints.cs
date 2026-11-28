using System.Security.Claims;
using Identity.Api.Data;
using Identity.Api.Models;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Endpoints;

public sealed record LoginRequest(string Email, string Password);

public static class AuthEndpoints
{
    public static IEndpointRouteBuilder MapAuthEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/auth").WithTags("Authentication");

        app.MapGet("/api/security/csrf", (HttpContext context, IAntiforgery antiforgery) =>
        {
            var tokens = antiforgery.GetAndStoreTokens(context);
            return Results.Ok(new { requestToken = tokens.RequestToken });
        }).WithTags("Security").WithName("GetAntiforgeryToken");

        group.MapPost("/login", async (
            LoginRequest request,
            HttpContext context,
            UserManager<ApplicationUser> userManager,
            IdentityDbContext db,
            CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(request.Email) || string.IsNullOrWhiteSpace(request.Password))
                return Results.BadRequest(new { error = "Email and password are required." });

            var user = await userManager.FindByEmailAsync(request.Email.Trim());
            if (user is null || !user.IsEnabled || await userManager.IsLockedOutAsync(user))
                return Results.Unauthorized();

            if (!await userManager.CheckPasswordAsync(user, request.Password))
            {
                await userManager.AccessFailedAsync(user);
                db.SecurityAuditLogs.Add(new SecurityAuditLog
                {
                    UserId = user.Id,
                    EventType = "LoginFailed",
                    IpAddress = context.Connection.RemoteIpAddress?.ToString()
                });
                await db.SaveChangesAsync(ct);
                return Results.Unauthorized();
            }

            await userManager.ResetAccessFailedCountAsync(user);
            var sessionId = Guid.NewGuid();
            var now = DateTimeOffset.UtcNow;
            db.UserSessions.Add(new UserSession
            {
                Id = sessionId,
                UserId = user.Id,
                CreatedAtUtc = now,
                LastSeenAtUtc = now,
                IdleExpiresAtUtc = now.AddMinutes(30),
                AbsoluteExpiresAtUtc = now.AddHours(8),
                IpAddress = context.Connection.RemoteIpAddress?.ToString(),
                UserAgent = context.Request.Headers["User-Agent"].ToString()
            });
            db.SecurityAuditLogs.Add(new SecurityAuditLog
            {
                UserId = user.Id,
                EventType = "LoginSucceeded",
                IpAddress = context.Connection.RemoteIpAddress?.ToString()
            });
            await db.SaveChangesAsync(ct);

            var claims = new List<Claim>
            {
                new(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new(ClaimTypes.Name, user.DisplayName),
                new(ClaimTypes.Email, user.Email ?? request.Email),
                new("sid", sessionId.ToString())
            };
            foreach (var role in await userManager.GetRolesAsync(user))
                claims.Add(new Claim(ClaimTypes.Role, role));

            var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
            await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal,
                new AuthenticationProperties
                {
                    IsPersistent = true,
                    AllowRefresh = true,
                    ExpiresUtc = now.AddMinutes(30)
                });

            return Results.Ok(new { authenticated = true, name = user.DisplayName, expiresInMinutes = 30 });
        }).WithName("Login");

        group.MapPost("/logout", async (HttpContext context, IdentityDbContext db, CancellationToken ct) =>
        {
            var sidValue = context.User.FindFirstValue("sid");
            if (Guid.TryParse(sidValue, out var sessionId))
            {
                var session = await db.UserSessions.SingleOrDefaultAsync(x => x.Id == sessionId, ct);
                if (session is not null && session.RevokedAtUtc is null)
                {
                    session.RevokedAtUtc = DateTimeOffset.UtcNow;
                    db.SecurityAuditLogs.Add(new SecurityAuditLog
                    {
                        UserId = session.UserId,
                        EventType = "Logout",
                        IpAddress = context.Connection.RemoteIpAddress?.ToString()
                    });
                    await db.SaveChangesAsync(ct);
                }
            }

            await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            return Results.Ok(new { authenticated = false });
        }).RequireAuthorization().WithName("Logout");

        group.MapGet("/me", async (ClaimsPrincipal principal, IdentityDbContext db, CancellationToken ct) =>
        {
            var userIdValue = principal.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!Guid.TryParse(userIdValue, out var userId))
                return Results.Unauthorized();

            var roles = await db.UserRoles.AsNoTracking()
                .Where(x => x.UserId == userId)
                .Join(db.Roles.AsNoTracking(), x => x.RoleId, x => x.Id, (x, role) => role.Name!)
                .ToListAsync(ct);

            var permissions = await (
                from userRole in db.UserRoles.AsNoTracking()
                join grant in db.RolePermissionGrants.AsNoTracking() on userRole.RoleId equals grant.RoleId
                join permission in db.Permissions.AsNoTracking() on grant.PermissionId equals permission.Id
                where userRole.UserId == userId
                select permission.Code).Distinct().ToListAsync(ct);

            return Results.Ok(new
            {
                id = userId,
                name = principal.FindFirstValue(ClaimTypes.Name),
                email = principal.FindFirstValue(ClaimTypes.Email),
                roles,
                permissions
            });
        }).RequireAuthorization().WithName("GetCurrentUser");

        return app;
    }
}