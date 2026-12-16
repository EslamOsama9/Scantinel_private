namespace GradProject.ScannerApi.Contracts.Users;

public record UserResponse(int Id, string Email, string DisplayName, DateTime CreatedAt);
