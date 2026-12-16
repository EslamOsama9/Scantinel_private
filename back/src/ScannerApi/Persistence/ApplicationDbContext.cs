namespace GradProject.ScannerApi.Persistence;

public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : DbContext(options)
{
    public DbSet<AppUser> Users => Set<AppUser>();
    public DbSet<UserToken> UserTokens => Set<UserToken>();
    public DbSet<ScanJob> ScanJobs => Set<ScanJob>();
    public DbSet<Finding> Findings => Set<Finding>();
    public DbSet<Target> Targets => Set<Target>();

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        FingerprintNewFindings();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        FingerprintNewFindings();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    /// <summary>Every finding gets its fingerprint here, whichever code path (ZAP, custom checks, seeder) created it.</summary>
    private void FingerprintNewFindings()
    {
        foreach (var entry in ChangeTracker.Entries<Finding>())
        {
            if (entry.State == EntityState.Added && string.IsNullOrEmpty(entry.Entity.Fingerprint))
            {
                entry.Entity.Fingerprint = FindingFingerprint.Compute(entry.Entity);
            }
        }
    }

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(Assembly.GetExecutingAssembly());
        base.OnModelCreating(modelBuilder);
    }
}
