namespace GradProject.ScannerApi.Contracts.Auth;

public record ConfirmEmailRequest(string Email, string Token);
