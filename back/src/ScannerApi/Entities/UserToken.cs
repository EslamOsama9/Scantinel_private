namespace GradProject.ScannerApi.Entities;

public enum UserTokenType
{
    Refresh,
    EmailConfirmation,
    PasswordReset
}

/// <summary>
/// One-time or rotating token. Only a SHA-256 hash is stored; the raw value is returned once.
/// </summary>
public sealed class UserToken
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public AppUser? User { get; set; }

    public UserTokenType Type { get; set; }
    public string TokenHash { get; set; } = string.Empty;

    /// <summary>Groups rotated refresh tokens so a reuse can revoke the whole chain.</summary>
    public Guid? FamilyId { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; }
    public DateTime? UsedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string? ReplacedByTokenHash { get; set; }
}
