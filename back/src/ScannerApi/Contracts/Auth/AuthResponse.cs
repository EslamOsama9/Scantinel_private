namespace GradProject.ScannerApi.Contracts.Auth;

public record AuthResponse(
    string Token,
    string TokenType,
    DateTime ExpiresAt,
    string RefreshToken,
    DateTime RefreshTokenExpiresAt,
    UserResponse User);
