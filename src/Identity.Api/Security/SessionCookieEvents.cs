using System.Security.Claims;
using Identity.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Security;

public sealed class SessionCookieEvents(IServiceScopeFactory scopeFactory, ILogger<SessionCookieEvents> logger)
    : CookieAuthenticationEvents
{
    public override async Task ValidatePrincipal(CookieValidatePrincipalContext context)
    {
        var sessionValue = context.Principal?.FindFirstValue("sid");
        if (!Guid.TryParse(sessionValue, out var sessionId))
        {
            await RejectAsync(context);
            return;
        }

        await using var scope = scopeFactory.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var now = DateTimeOffset.UtcNow;
        var session = await db.UserSessions.SingleOrDefaultAsync(x => x.Id == sessionId);
        if (session is null || session.RevokedAtUtc is not null ||
            session.IdleExpiresAtUtc <= now || session.AbsoluteExpiresAtUtc <= now ||
            !await db.Users.AnyAsync(x => x.Id == session.UserId && x.IsEnabled))
        {
            logger.LogInformation("Rejected expired, disabled-user, or revoked session {SessionId}.", sessionId);
            await RejectAsync(context);
            return;
        }

        if (session.LastSeenAtUtc <= now.AddMinutes(-5))
        {
            session.LastSeenAtUtc = now;
            session.IdleExpiresAtUtc = now.AddMinutes(30) < session.AbsoluteExpiresAtUtc
                ? now.AddMinutes(30) : session.AbsoluteExpiresAtUtc;
            await db.SaveChangesAsync();
        }
    }

    public override Task RedirectToLogin(RedirectContext<CookieAuthenticationOptions> context)
    {
        context.Response.StatusCode = StatusCodes.Status401Unauthorized;
        return Task.CompletedTask;
    }

    public override Task RedirectToAccessDenied(RedirectContext<CookieAuthenticationOptions> context)
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return Task.CompletedTask;
    }

    private static async Task RejectAsync(CookieValidatePrincipalContext context)
    {
        context.RejectPrincipal();
        await context.HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    }
}