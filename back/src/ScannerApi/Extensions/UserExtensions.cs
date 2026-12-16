using System.Security.Claims;

namespace GradProject.ScannerApi.Extensions;

public static class UserExtensions
{
    /// <summary>
    /// Reads the user id from <see cref="ClaimTypes.NameIdentifier"/> (the JWT "sub" claim mapped by JwtBearer).
    /// Null means the token has no usable identity.
    /// </summary>
    public static int? GetUserId(this ClaimsPrincipal user)
        => int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
}
