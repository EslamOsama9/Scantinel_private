namespace GradProject.ScannerApi.Entities;

public enum TargetVerificationMethod
{
    File,
    Dns
}

/// <summary>
/// A website a user wants to scan. Ownership is proven per host, either with a file at
/// /.well-known/scantinel.txt or with a DNS TXT record holding <see cref="VerificationToken"/>.
/// </summary>
public sealed class Target
{
    public int Id { get; set; }

    public int UserId { get; set; }
    public AppUser? User { get; set; }

    /// <summary>Lower-case host name without port (ownership is per host).</summary>
    public string Host { get; set; } = string.Empty;

    /// <summary>Origin the user added, e.g. https://myshop.com/ — used for the file check and as the default scan URL.</summary>
    public string Url { get; set; } = string.Empty;

    /// <summary>Full value the user must publish, e.g. "scantinel-verify=8f3a...".</summary>
    public string VerificationToken { get; set; } = string.Empty;

    public DateTime? VerifiedAt { get; set; }
    public TargetVerificationMethod? VerifiedVia { get; set; }

    public DateTime? LastCheckedAt { get; set; }

    /// <summary>Why the last verification attempt failed; null after a success.</summary>
    public string? LastCheckError { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<ScanJob> ScanJobs { get; set; } = [];
}
