namespace GradProject.ScannerApi.Services;

public interface IUserService
{
    Task<Result<UserResponse>> GetProfileAsync(int userId, CancellationToken cancellationToken = default);
}
