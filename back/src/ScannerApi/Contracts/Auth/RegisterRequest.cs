namespace GradProject.ScannerApi.Contracts.Auth;

public record RegisterRequest(string Email, string Password, string? DisplayName);
