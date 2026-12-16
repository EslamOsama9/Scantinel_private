namespace GradProject.ScannerApi.Entities;

/// <summary>
/// An API account. Every scan job belongs to exactly one user.
/// </summary>
public sealed class AppUser
{
    public int Id { get; set; }

    public string Email { get; set; } = string.Empty;

    /// <summary>Uppercase email used for case-insensitive uniqueness and login lookups.</summary>
    public string NormalizedEmail { get; set; } = string.Empty;

    public string DisplayName { get; set; } = string.Empty;

    /// <summary>ASP.NET Identity PBKDF2 hash — never store plain passwords.</summary>
    public string PasswordHash { get; set; } = string.Empty;

    public bool EmailConfirmed { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<ScanJob> ScanJobs { get; set; } = [];
}
