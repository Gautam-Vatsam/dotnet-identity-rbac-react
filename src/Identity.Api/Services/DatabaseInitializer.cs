using Identity.Api.Data;
using Identity.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Services;

public sealed class DatabaseInitializer(
    IdentityDbContext db,
    RoleManager<ApplicationRole> roleManager,
    UserManager<ApplicationUser> userManager,
    IConfiguration configuration,
    ILogger<DatabaseInitializer> logger)
{
    private static readonly (string Module, string ModuleName, string Screen, string ScreenName, string[] Actions)[] Catalog =
    [
        ("Core", "Core Administration", "Users", "User Management", ["View", "Create", "Edit", "Disable"]),
        ("Core", "Core Administration", "Roles", "Role & Permission Management", ["View", "Edit"]),
        ("Core", "Core Administration", "Sessions", "Session Management", ["View", "Revoke"])
    ];

    public async Task InitializeAsync(CancellationToken ct = default)
    {
        await db.Database.EnsureCreatedAsync(ct);
        foreach (var moduleGroup in Catalog.GroupBy(x => (x.Module, x.ModuleName)))
        {
            var module = await db.Modules.SingleOrDefaultAsync(x => x.Code == moduleGroup.Key.Module, ct);
            if (module is null)
            {
                module = new AppModule { Code = moduleGroup.Key.Module, Name = moduleGroup.Key.ModuleName };
                db.Modules.Add(module);
                await db.SaveChangesAsync(ct);
            }

            foreach (var item in moduleGroup)
            {
                var screen = await db.Screens.SingleOrDefaultAsync(
                    x => x.ModuleId == module.Id && x.Code == item.Screen, ct);
                if (screen is null)
                {
                    screen = new AppScreen { ModuleId = module.Id, Code = item.Screen, Name = item.ScreenName };
                    db.Screens.Add(screen);
                    await db.SaveChangesAsync(ct);
                }

                foreach (var action in item.Actions)
                {
                    var code = item.Module + "." + item.Screen + "." + action;
                    if (!await db.Permissions.AnyAsync(x => x.Code == code, ct))
                    {
                        db.Permissions.Add(new AppPermission
                        {
                            ScreenId = screen.Id,
                            Action = action,
                            Code = code,
                            Name = action
                        });
                    }
                }
            }
        }

        await db.SaveChangesAsync(ct);
        var superAdmin = await roleManager.FindByNameAsync("SuperAdmin");
        if (superAdmin is null)
        {
            superAdmin = new ApplicationRole { Name = "SuperAdmin", Description = "All demonstration permissions" };
            var roleResult = await roleManager.CreateAsync(superAdmin);
            if (!roleResult.Succeeded)
                throw new InvalidOperationException(string.Join("; ", roleResult.Errors.Select(x => x.Description)));
        }

        var allPermissionIds = await db.Permissions.Select(x => x.Id).ToListAsync(ct);
        var grantedIds = await db.RolePermissionGrants
            .Where(x => x.RoleId == superAdmin.Id).Select(x => x.PermissionId).ToListAsync(ct);
        foreach (var permissionId in allPermissionIds.Except(grantedIds))
            db.RolePermissionGrants.Add(new RolePermissionGrant { RoleId = superAdmin.Id, PermissionId = permissionId });
        await db.SaveChangesAsync(ct);

        var email = configuration["DEMO_ADMIN_EMAIL"] ?? configuration["DemoAdmin:Email"];
        var password = configuration["DEMO_ADMIN_PASSWORD"] ?? configuration["DemoAdmin:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password))
        {
            logger.LogWarning("Demo administrator was not seeded. Set DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD for local demonstration.");
            return;
        }

        var user = await userManager.FindByEmailAsync(email);
        if (user is null)
        {
            user = new ApplicationUser
            {
                UserName = email,
                Email = email,
                EmailConfirmed = true,
                DisplayName = "Demo Administrator",
                IsEnabled = true,
                LockoutEnabled = true
            };
            var createResult = await userManager.CreateAsync(user, password);
            if (!createResult.Succeeded)
                throw new InvalidOperationException(string.Join("; ", createResult.Errors.Select(x => x.Description)));
        }

        if (!await userManager.IsInRoleAsync(user, "SuperAdmin"))
        {
            var addRoleResult = await userManager.AddToRoleAsync(user, "SuperAdmin");
            if (!addRoleResult.Succeeded)
                throw new InvalidOperationException(string.Join("; ", addRoleResult.Errors.Select(x => x.Description)));
        }
    }
}