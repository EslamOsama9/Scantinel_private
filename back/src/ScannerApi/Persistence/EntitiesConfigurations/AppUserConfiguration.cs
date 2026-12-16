using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace GradProject.ScannerApi.Persistence.EntitiesConfigurations;

public class AppUserConfiguration : IEntityTypeConfiguration<AppUser>
{
    public void Configure(EntityTypeBuilder<AppUser> builder)
    {
        builder.HasIndex(u => u.NormalizedEmail).IsUnique();

        // A user owns their scans: deleting the account removes its scan history.
        builder.HasMany(u => u.ScanJobs)
            .WithOne(j => j.User!)
            .HasForeignKey(j => j.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
