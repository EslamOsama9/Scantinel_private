namespace GradProject.ScannerApi.Errors;

public record UserErrors
{
    public static readonly Error DuplicatedEmail =
        new("User.DuplicatedEmail", "An account with this email already exists.", StatusCodes.Status409Conflict);

    public static readonly Error InvalidCredentials =
        new("User.InvalidCredentials", "Invalid email or password.", StatusCodes.Status401Unauthorized);

    public static readonly Error EmailNotConfirmed =
        new("User.EmailNotConfirmed", "Email is not confirmed. Call /api/auth/confirm-email first.", StatusCodes.Status403Forbidden);

    public static readonly Error InvalidConfirmationToken =
        new("User.InvalidConfirmationToken", "Invalid, expired or already used confirmation token.", StatusCodes.Status400BadRequest);

    public static readonly Error InvalidRefreshToken =
        new("User.InvalidRefreshToken", "Invalid, expired or reused refresh token.", StatusCodes.Status401Unauthorized);

    public static readonly Error InvalidResetToken =
        new("User.InvalidResetToken", "Invalid, expired or already used reset token.", StatusCodes.Status400BadRequest);

    public static readonly Error EmailNotSent =
        new("User.EmailNotSent", "We could not send the email right now. Please try again in a few minutes.", StatusCodes.Status503ServiceUnavailable);

    public static readonly Error InvalidCurrentPassword =
        new("User.InvalidCurrentPassword", "Current password is incorrect.", StatusCodes.Status400BadRequest);

    public static readonly Error UserNotFound =
        new("User.NotFound", "The account for this token no longer exists.", StatusCodes.Status401Unauthorized);
}
