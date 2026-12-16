using System.ComponentModel.DataAnnotations;

namespace GradProject.ScannerApi.Settings;

/// <summary>
/// SMTP settings for <see cref="Services.EmailService"/>. Every registration and password reset is
/// delivered through them. Keep User/Password in user-secrets, never in appsettings.
/// </summary>
public sealed class MailSettings
{
    public const string SectionName = "Smtp";

    public string Host { get; init; } = string.Empty;

    [Range(1, 65535)]
    public int Port { get; init; } = 587;

    public string User { get; init; } = string.Empty;
    public string Password { get; init; } = string.Empty;
    public string From { get; init; } = string.Empty;
    public bool EnableSsl { get; init; } = true;
}
