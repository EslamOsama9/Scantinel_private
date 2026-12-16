using Microsoft.AspNetCore.Identity;

namespace GradProject.ScannerApi.Persistence;

/// <summary>
/// Idempotent demo data: two accounts (Alice and Bob) with their websites, scans and findings.
/// Every other account comes from registration. Runs after Database.Migrate().
/// </summary>
public static class DbSeeder
{
    public const string AliceEmail = "alice@gradproject.local";
    public const string BobEmail = "bob@gradproject.local";
    public const string DemoPassword = "Demo@12345";

    public static async Task SeedAsync(IServiceProvider services)
    {
        var db = services.GetRequiredService<ApplicationDbContext>();
        var hasher = services.GetRequiredService<PasswordHasher<AppUser>>();

        var alice = await EnsureUserAsync(db, hasher, AliceEmail, "Alice Demo");
        var bob = await EnsureUserAsync(db, hasher, BobEmail, "Bob Demo");

        // Already seeded (e.g. app restarted) — don't duplicate scans or findings.
        if (await db.ScanJobs.AnyAsync(j => DemoScans.Targets.Contains(j.TargetUrl)))
        {
            return;
        }

        var websites = DemoScans.CreateWebsites(alice.Id, bob.Id);
        db.Targets.AddRange(websites);
        await db.SaveChangesAsync();

        // One by one: the rescan must get a higher id than the scan it is compared with.
        foreach (var job in DemoScans.Create(alice.Id, bob.Id, websites))
        {
            db.ScanJobs.Add(job);
            await db.SaveChangesAsync();
        }
    }

    private static async Task<AppUser> EnsureUserAsync(
        ApplicationDbContext db, PasswordHasher<AppUser> hasher, string email, string displayName)
    {
        var normalized = email.ToUpperInvariant();
        var user = await db.Users.SingleOrDefaultAsync(u => u.NormalizedEmail == normalized);
        if (user is not null)
        {
            return user;
        }

        user = new AppUser
        {
            Email = email,
            NormalizedEmail = normalized,
            DisplayName = displayName,
            EmailConfirmed = true,
            PasswordHash = string.Empty
        };
        user.PasswordHash = hasher.HashPassword(user, DemoPassword);
        db.Users.Add(user);
        await db.SaveChangesAsync();
        return user;
    }
}
