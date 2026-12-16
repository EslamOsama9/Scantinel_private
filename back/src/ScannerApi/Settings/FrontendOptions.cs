using System.ComponentModel.DataAnnotations;

namespace GradProject.ScannerApi.Settings;

public sealed class FrontendOptions
{
    public const string SectionName = "Frontend";

    /// <summary>Used to build confirm-email / reset-password links.</summary>
    [Required, Url]
    public string BaseUrl { get; init; } = "http://localhost:3000";

    /// <summary>Exact origins allowed by CORS. Wildcard is not used because credentials are allowed.</summary>
    public string[] AllowedOrigins { get; init; } = ["http://localhost:3000"];
}
