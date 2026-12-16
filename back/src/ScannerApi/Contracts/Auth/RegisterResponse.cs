namespace GradProject.ScannerApi.Contracts.Auth;

/// <summary>The account is created unconfirmed; the confirmation link is only ever sent by email.</summary>
public record RegisterResponse(UserResponse User, string Message);
