using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GradProject.ScannerApi.Persistence.EntitiesConfigurations;

public class ScanJobConfiguration : IEntityTypeConfiguration<ScanJob>
{
    public void Configure(EntityTypeBuilder<ScanJob> builder)
    {
        builder.Property(j => j.Status).HasConversion<string>();

        builder.HasIndex(j => j.UserId);

        builder.HasMany(j => j.Findings)
            .WithOne(f => f.ScanJob!)
            .HasForeignKey(f => f.ScanJobId);
    }
}
