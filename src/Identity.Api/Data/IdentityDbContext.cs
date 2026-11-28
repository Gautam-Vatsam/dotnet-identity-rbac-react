using Identity.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Identity.Api.Data;

public sealed class IdentityDbContext(DbContextOptions<IdentityDbContext> options)
    : IdentityDbContext<ApplicationUser, ApplicationRole, Guid>(options)
{
    public DbSet<UserSession> UserSessions => Set<UserSession>();
    public DbSet<AppModule> Modules => Set<AppModule>();
    public DbSet<AppScreen> Screens => Set<AppScreen>();
    public DbSet<AppPermission> Permissions => Set<AppPermission>();
    public DbSet<RolePermissionGrant> RolePermissionGrants => Set<RolePermissionGrant>();
    public DbSet<SecurityAuditLog> SecurityAuditLogs => Set<SecurityAuditLog>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);
        builder.Entity<UserSession>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.UserId, x.RevokedAtUtc, x.IdleExpiresAtUtc });
            e.Property(x => x.IpAddress).HasMaxLength(64);
            e.Property(x => x.UserAgent).HasMaxLength(512);
            e.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
        builder.Entity<AppModule>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Code).IsUnique();
            e.Property(x => x.Code).HasMaxLength(80).IsRequired();
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
        });
        builder.Entity<AppScreen>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => new { x.ModuleId, x.Code }).IsUnique();
            e.Property(x => x.Code).HasMaxLength(80).IsRequired();
            e.HasOne(x => x.Module).WithMany(x => x.Screens).HasForeignKey(x => x.ModuleId);
        });
        builder.Entity<AppPermission>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.Code).IsUnique();
            e.Property(x => x.Code).HasMaxLength(240).IsRequired();
            e.HasOne(x => x.Screen).WithMany(x => x.Permissions).HasForeignKey(x => x.ScreenId);
        });
        builder.Entity<RolePermissionGrant>(e =>
        {
            e.HasKey(x => new { x.RoleId, x.PermissionId });
            e.HasOne(x => x.Role).WithMany().HasForeignKey(x => x.RoleId);
            e.HasOne(x => x.Permission).WithMany().HasForeignKey(x => x.PermissionId);
        });
        builder.Entity<SecurityAuditLog>(e =>
        {
            e.HasKey(x => x.Id);
            e.HasIndex(x => x.OccurredAtUtc);
            e.Property(x => x.EventType).HasMaxLength(100).IsRequired();
            e.Property(x => x.Details).HasMaxLength(2000);
            e.Property(x => x.IpAddress).HasMaxLength(64);
        });
    }
}