using System.Security.Cryptography;
using System.Text;

namespace GradProject.ScannerApi.Services;

/// <summary>Only a SHA-256 hash of each token is stored; the raw value is returned once.</summary>
public sealed class OpaqueTokenService(ApplicationDbContext context) : IOpaqueTokenService
{
    private readonly ApplicationDbContext _context = context;

    /// <summary>URL-safe 256-bit random token.</summary>
    public static string Generate()
        => Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');

    public static string Hash(string token)
        => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));

    public static bool IsActive(UserToken token)
        => token.RevokedAt is null && token.UsedAt is null && token.ExpiresAt > DateTime.UtcNow;

    public async Task<IssuedToken> IssueAsync(
        int userId, UserTokenType type, TimeSpan ttl, Guid? familyId = null, CancellationToken cancellationToken = default)
    {
        var value = Generate();
        var entity = new UserToken
        {
            UserId = userId,
            Type = type,
            TokenHash = Hash(value),
            FamilyId = familyId,
            ExpiresAt = DateTime.UtcNow.Add(ttl)
        };

        _context.UserTokens.Add(entity);
        await _context.SaveChangesAsync(cancellationToken);
        return new IssuedToken(value, entity.TokenHash, entity.ExpiresAt);
    }

    public async Task<UserToken?> FindAsync(string token, UserTokenType type, CancellationToken cancellationToken = default)
    {
        var hash = Hash(token);
        return await _context.UserTokens
            .Include(t => t.User)
            .SingleOrDefaultAsync(t => t.TokenHash == hash && t.Type == type, cancellationToken);
    }

    public async Task RevokeFamilyAsync(Guid familyId, CancellationToken cancellationToken = default)
    {
        var tokens = await _context.UserTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var token in tokens)
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task RevokeAllAsync(int userId, UserTokenType type, CancellationToken cancellationToken = default)
    {
        var tokens = await _context.UserTokens
            .Where(t => t.UserId == userId && t.Type == type && t.RevokedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var token in tokens)
        {
            token.RevokedAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync(cancellationToken);
    }
}
