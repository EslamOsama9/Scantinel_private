using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GradProject.ScannerApi.Persistence.EntitiesConfigurations;

public class FindingConfiguration : IEntityTypeConfiguration<Finding>
{
    public void Configure(EntityTypeBuilder<Finding> builder)
    {
        builder.Property(f => f.Category).HasConversion<string>();

        builder.HasIndex(f => f.ScanJobId);
        builder.HasIndex(f => f.Category);

        builder.Property(f => f.Fingerprint).HasMaxLength(64);
        builder.HasIndex(f => f.Fingerprint);

        builder.Property(f => f.Status).HasConversion<string>().HasMaxLength(20);
        builder.Property(f => f.Note).HasMaxLength(2000);

        builder.Property(f => f.Verification).HasConversion<string>().HasMaxLength(30);
        builder.Property(f => f.VerificationDetail).HasMaxLength(1000);
    }
}
