using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GradProject.ScannerApi.Persistence.EntitiesConfigurations;

public class TargetConfiguration : IEntityTypeConfiguration<Target>
{
    public void Configure(EntityTypeBuilder<Target> builder)
    {
        builder.Property(t => t.Host).HasMaxLength(253);
        builder.Property(t => t.Url).HasMaxLength(2048);
        builder.Property(t => t.VerificationToken).HasMaxLength(100);
        builder.Property(t => t.VerifiedVia).HasConversion<string>().HasMaxLength(10);
        builder.Property(t => t.LastCheckError).HasMaxLength(500);

        // One entry per host per user.
        builder.HasIndex(t => new { t.UserId, t.Host }).IsUnique();

        builder.HasOne(t => t.User)
            .WithMany()
            .HasForeignKey(t => t.UserId)
            .OnDelete(DeleteBehavior.Cascade);

        // Scans keep their history when a target is removed. SQL Server rejects a second
        // cascade path from Users to ScanJobs, so the column is cleared by the service.
        builder.HasMany(t => t.ScanJobs)
            .WithOne(j => j.Target)
            .HasForeignKey(j => j.TargetId)
            .OnDelete(DeleteBehavior.ClientSetNull);
    }
}
