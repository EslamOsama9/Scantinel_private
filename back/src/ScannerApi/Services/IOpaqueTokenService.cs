namespace GradProject.ScannerApi.Services;

public sealed record IssuedToken(string Value, string Hash, DateTime ExpiresAt);

/// <summary>Creates, looks up and revokes opaque tokens (refresh / email confirmation / password reset).</summary>
public interface IOpaqueTokenService
{
    Task<IssuedToken> IssueAsync(int userId, UserTokenType type, TimeSpan ttl, Guid? familyId = null, CancellationToken cancellationToken = default);
    Task<UserToken?> FindAsync(string token, UserTokenType type, CancellationToken cancellationToken = default);
    Task RevokeFamilyAsync(Guid familyId, CancellationToken cancellationToken = default);
    Task RevokeAllAsync(int userId, UserTokenType type, CancellationToken cancellationToken = default);
}
