using System.ComponentModel.DataAnnotations;

namespace GradProject.ScannerApi.Settings;

/// <summary>
/// Lifetimes of the links sent by email. Confirmation is always required, and tokens are only ever
/// delivered by email (see <see cref="MailSettings"/>).
/// </summary>
public sealed class EmailOptions
{
    public const string SectionName = "Email";

    [Range(1, int.MaxValue)]
    public int ConfirmationTtlHours { get; init; } = 24;

    [Range(1, int.MaxValue)]
    public int PasswordResetTtlMinutes { get; init; } = 30;
}
