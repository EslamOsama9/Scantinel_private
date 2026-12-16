namespace GradProject.ScannerApi.Services;

public sealed class UserService(ApplicationDbContext context) : IUserService
{
    private readonly ApplicationDbContext _context = context;

    public async Task<Result<UserResponse>> GetProfileAsync(int userId, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users
            .AsNoTracking()
            .Where(u => u.Id == userId)
            .ProjectToType<UserResponse>()
            .SingleOrDefaultAsync(cancellationToken);

        return user is null
            ? Result.Failure<UserResponse>(UserErrors.UserNotFound)
            : Result.Success(user);
    }
}
