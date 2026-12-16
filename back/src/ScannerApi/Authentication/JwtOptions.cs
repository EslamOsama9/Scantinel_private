using System.ComponentModel.DataAnnotations;

namespace GradProject.ScannerApi.Authentication;

public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    /// <summary>HMAC-SHA256 signing key. Set it via configuration or the Jwt__Key environment variable.</summary>
    [Required, MinLength(32, ErrorMessage = "Jwt:Key must be at least 32 characters.")]
    public string Key { get; init; } = string.Empty;

    [Required]
    public string Issuer { get; init; } = "GradProject.ScannerApi";

    [Required]
    public string Audience { get; init; } = "GradProject.ScannerApi.Client";

    [Range(1, int.MaxValue)]
    public int ExpiryMinutes { get; init; } = 60;

    [Range(1, int.MaxValue)]
    public int RefreshTokenDays { get; init; } = 14;
}
