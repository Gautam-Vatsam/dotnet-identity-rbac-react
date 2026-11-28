using Identity.Api.Data;
using Identity.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Endpoints;

public sealed record UpdateRolePermissionsRequest(List<string> PermissionCodes);

public static class AdminEndpoints
{
    public static IEndpointRouteBuilder MapAdminEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/admin").WithTags("Administration").RequireAuthorization();

        group.MapGet("/users", async (UserManager<ApplicationUser> users, CancellationToken ct) =>
        {
            var result = await users.Users.AsNoTracking()
                .OrderBy(x => x.Email)
                .Select(x => new { x.Id, x.Email, x.DisplayName, x.IsEnabled, x.LockoutEnd })
                .ToListAsync(ct);
            return Results.Ok(result);
        }).RequireAuthorization("Permission:Core.Users.View");

        group.MapGet("/roles", async (IdentityDbContext db, CancellationToken ct) =>
        {
            var roles = await db.Roles.AsNoTracking().OrderBy(x => x.Name).ToListAsync(ct);
            var catalog = await db.Permissions.AsNoTracking()
                .OrderBy(x => x.Code)
                .Select(x => new
                {
                    x.Code, x.Name, x.Action,
                    Screen = x.Screen!.Code,
                    ScreenName = x.Screen.Name,
                    Module = x.Screen.Module!.Code,
                    ModuleName = x.Screen.Module.Name
                }).ToListAsync(ct);

            var grants = await db.RolePermissionGrants.AsNoTracking()
                .Select(x => new { x.RoleId, Code = x.Permission!.Code }).ToListAsync(ct);

            return Results.Ok(new
            {
                catalog,
                roles = roles.Select(role => new
                {
                    role.Id, role.Name, role.Description,
                    permissions = grants.Where(x => x.RoleId == role.Id).Select(x => x.Code).ToArray()
                })
            });
        }).RequireAuthorization("Permission:Core.Roles.View");

        group.MapPut("/roles/{roleId:guid}/permissions", async (
            Guid roleId,
            UpdateRolePermissionsRequest request,
            IdentityDbContext db,
            CancellationToken ct) =>
        {
            var role = await db.Roles.SingleOrDefaultAsync(x => x.Id == roleId, ct);
            if (role is null) return (IResult)Results.NotFound();

            var requested = request.PermissionCodes.Distinct(StringComparer.Ordinal).ToArray();
            var available = await db.Permissions.Where(x => requested.Contains(x.Code))
                .Select(x => new { x.Id, x.Code }).ToListAsync(ct);
            if (available.Count != requested.Length)
                return (IResult)Results.BadRequest(new { error = "One or more permission codes are invalid." });

            var existing = await db.RolePermissionGrants.Where(x => x.RoleId == roleId).ToListAsync(ct);
            db.RolePermissionGrants.RemoveRange(existing);
            foreach (var permission in available)
                db.RolePermissionGrants.Add(new RolePermissionGrant { RoleId = roleId, PermissionId = permission.Id });

            await db.SaveChangesAsync(ct);
            return (IResult)Results.Ok(new { roleId, permissionCodes = available.Select(x => x.Code).ToArray() });
        }).RequireAuthorization("Permission:Core.Roles.Edit");

        group.MapGet("/sessions", async (IdentityDbContext db, CancellationToken ct) =>
        {
            var items = await db.UserSessions.AsNoTracking()
                .OrderByDescending(x => x.CreatedAtUtc).Take(100)
                .Join(db.Users.AsNoTracking(), session => session.UserId, user => user.Id,
                    (session, user) => new
                    {
                        session.Id, session.UserId, user.Email, user.DisplayName,
                        session.CreatedAtUtc, session.LastSeenAtUtc,
                        session.IdleExpiresAtUtc, session.AbsoluteExpiresAtUtc,
                        session.RevokedAtUtc, session.IpAddress
                    }).ToListAsync(ct);
            return Results.Ok(items);
        }).RequireAuthorization("Permission:Core.Sessions.View");

        group.MapDelete("/sessions/{sessionId:guid}", async (
            Guid sessionId,
            IdentityDbContext db,
            CancellationToken ct) =>
        {
            var session = await db.UserSessions.SingleOrDefaultAsync(x => x.Id == sessionId, ct);
            if (session is null) return (IResult)Results.NotFound();
            session.RevokedAtUtc ??= DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return (IResult)Results.NoContent();
        }).RequireAuthorization("Permission:Core.Sessions.Revoke");

        return app;
    }
}