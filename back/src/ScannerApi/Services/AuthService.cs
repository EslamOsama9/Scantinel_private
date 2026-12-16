using Microsoft.AspNetCore.Identity;

namespace GradProject.ScannerApi.Services;

public sealed class AuthService(
    ApplicationDbContext context,
    PasswordHasher<AppUser> passwordHasher,
    IOpaqueTokenService tokenService,
    IJwtProvider jwtProvider,
    IEmailSender emailSender,
    IOptions<JwtOptions> jwtOptions,
    IOptions<EmailOptions> emailOptions,
    IOptions<FrontendOptions> frontendOptions,
    ILogger<AuthService> logger) : IAuthService
{
    private readonly ApplicationDbContext _context = context;
    private readonly PasswordHasher<AppUser> _passwordHasher = passwordHasher;
    private readonly IOpaqueTokenService _tokenService = tokenService;
    private readonly IJwtProvider _jwtProvider = jwtProvider;
    private readonly IEmailSender _emailSender = emailSender;
    private readonly JwtOptions _jwtOptions = jwtOptions.Value;
    private readonly EmailOptions _emailOptions = emailOptions.Value;
    private readonly ILogger<AuthService> _logger = logger;
    private readonly FrontendOptions _frontendOptions = frontendOptions.Value;

    public async Task<Result<RegisterResponse>> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default)
    {
        var email = request.Email.Trim();
        var normalized = Normalize(email);
        if (await _context.Users.AnyAsync(u => u.NormalizedEmail == normalized, cancellationToken))
        {
            return Result.Failure<RegisterResponse>(UserErrors.DuplicatedEmail);
        }

        var user = new AppUser
        {
            Email = email,
            NormalizedEmail = normalized,
            DisplayName = string.IsNullOrWhiteSpace(request.DisplayName)
                ? email.Split('@')[0]
                : request.DisplayName.Trim(),
            EmailConfirmed = false
        };
        user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);

        // The account only exists if its confirmation email went out; otherwise the email address
        // would be taken by an account nobody can ever confirm.
        await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

        _context.Users.Add(user);
        await _context.SaveChangesAsync(cancellationToken);

        var confirmation = await IssueConfirmationAsync(user, cancellationToken);
        if (!await TrySendConfirmationEmailAsync(user, confirmation, cancellationToken))
        {
            return Result.Failure<RegisterResponse>(UserErrors.EmailNotSent);
        }

        await transaction.CommitAsync(cancellationToken);

        return Result.Success(new RegisterResponse(
            user.Adapt<UserResponse>(), $"We sent a confirmation link to {user.Email}. Open it to activate your account."));
    }

    public async Task<Result<AuthResponse>> ConfirmEmailAsync(ConfirmEmailRequest request, CancellationToken cancellationToken = default)
    {
        var stored = await _tokenService.FindAsync(request.Token, UserTokenType.EmailConfirmation, cancellationToken);
        if (stored?.User is null || !OpaqueTokenService.IsActive(stored) ||
            stored.User.NormalizedEmail != Normalize(request.Email))
        {
            return Result.Failure<AuthResponse>(UserErrors.InvalidConfirmationToken);
        }

        stored.UsedAt = DateTime.UtcNow;
        stored.User.EmailConfirmed = true;
        await _context.SaveChangesAsync(cancellationToken);

        return Result.Success(await IssueSessionAsync(stored.User, cancellationToken));
    }

    /// <summary>Always succeeds with the same shape, so account existence is not revealed.</summary>
    public async Task<Result<MessageResponse>> ResendConfirmationAsync(ResendConfirmationRequest request, CancellationToken cancellationToken = default)
    {
        const string message = "If the account needs confirmation, a new confirmation link has been sent.";

        var user = await _context.Users.SingleOrDefaultAsync(u => u.NormalizedEmail == Normalize(request.Email), cancellationToken);
        if (user is null || user.EmailConfirmed)
        {
            return Result.Success(new MessageResponse(message));
        }

        var token = await IssueConfirmationAsync(user, cancellationToken);
        if (!await TrySendConfirmationEmailAsync(user, token, cancellationToken))
        {
            return Result.Failure<MessageResponse>(UserErrors.EmailNotSent);
        }

        return Result.Success(new MessageResponse(message));
    }

    public async Task<Result<AuthResponse>> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.SingleOrDefaultAsync(u => u.NormalizedEmail == Normalize(request.Email), cancellationToken);
        if (user is null)
        {
            return Result.Failure<AuthResponse>(UserErrors.InvalidCredentials);
        }

        var verification = _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (verification is not (PasswordVerificationResult.Success or PasswordVerificationResult.SuccessRehashNeeded))
        {
            return Result.Failure<AuthResponse>(UserErrors.InvalidCredentials);
        }

        if (!user.EmailConfirmed)
        {
            return Result.Failure<AuthResponse>(UserErrors.EmailNotConfirmed);
        }

        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _passwordHasher.HashPassword(user, request.Password);
            await _context.SaveChangesAsync(cancellationToken);
        }

        return Result.Success(await IssueSessionAsync(user, cancellationToken));
    }

    /// <summary>Rotates a refresh token. Reuse of an already-consumed token revokes the whole family.</summary>
    public async Task<Result<AuthResponse>> RefreshAsync(RefreshTokenRequest request, CancellationToken cancellationToken = default)
    {
        var stored = await _tokenService.FindAsync(request.RefreshToken, UserTokenType.Refresh, cancellationToken);
        if (stored?.User is null || stored.RevokedAt is not null || stored.ExpiresAt <= DateTime.UtcNow)
        {
            return Result.Failure<AuthResponse>(UserErrors.InvalidRefreshToken);
        }

        if (stored.UsedAt is not null)
        {
            if (stored.FamilyId is not null)
            {
                await _tokenService.RevokeFamilyAsync(stored.FamilyId.Value, cancellationToken);
            }

            return Result.Failure<AuthResponse>(UserErrors.InvalidRefreshToken);
        }

        var familyId = stored.FamilyId ?? Guid.NewGuid();
        var next = await _tokenService.IssueAsync(
            stored.UserId, UserTokenType.Refresh, TimeSpan.FromDays(_jwtOptions.RefreshTokenDays), familyId, cancellationToken);

        stored.UsedAt = DateTime.UtcNow;
        stored.ReplacedByTokenHash = next.Hash;
        await _context.SaveChangesAsync(cancellationToken);

        var (accessToken, expiresAt) = _jwtProvider.GenerateToken(stored.User);
        return Result.Success(new AuthResponse(
            accessToken, "Bearer", expiresAt, next.Value, next.ExpiresAt, stored.User.Adapt<UserResponse>()));
    }

    public async Task<Result<MessageResponse>> LogoutAsync(int userId, LogoutRequest request, CancellationToken cancellationToken = default)
    {
        var stored = await _tokenService.FindAsync(request.RefreshToken, UserTokenType.Refresh, cancellationToken);
        if (stored is null || stored.UserId != userId)
        {
            return Result.Success(new MessageResponse("Refresh token was not active for this user."));
        }

        stored.RevokedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        return Result.Success(new MessageResponse("Logged out; refresh token revoked."));
    }

    /// <summary>Always succeeds with the same message, so account existence is not revealed.</summary>
    public async Task<Result<MessageResponse>> ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken = default)
    {
        const string message = "If the account exists, a password reset link has been sent.";

        var user = await _context.Users.SingleOrDefaultAsync(u => u.NormalizedEmail == Normalize(request.Email), cancellationToken);
        if (user is null)
        {
            return Result.Success(new MessageResponse(message));
        }

        await _tokenService.RevokeAllAsync(user.Id, UserTokenType.PasswordReset, cancellationToken);
        var issued = await _tokenService.IssueAsync(
            user.Id, UserTokenType.PasswordReset, TimeSpan.FromMinutes(_emailOptions.PasswordResetTtlMinutes), cancellationToken: cancellationToken);

        var body = EmailBodyBuilder.GenerateEmailBody("PasswordReset", new Dictionary<string, string>
        {
            ["{{name}}"] = user.DisplayName,
            ["{{action_url}}"] = BuildLink("reset-password", user.Email, issued.Value),
            ["{{ttl_minutes}}"] = _emailOptions.PasswordResetTtlMinutes.ToString()
        });
        if (!await TrySendAsync(user.Email, "Reset your password", body, cancellationToken))
        {
            return Result.Failure<MessageResponse>(UserErrors.EmailNotSent);
        }

        return Result.Success(new MessageResponse(message));
    }

    public async Task<Result> ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken = default)
    {
        var stored = await _tokenService.FindAsync(request.Token, UserTokenType.PasswordReset, cancellationToken);
        if (stored?.User is null || !OpaqueTokenService.IsActive(stored) ||
            stored.User.NormalizedEmail != Normalize(request.Email))
        {
            return Result.Failure(UserErrors.InvalidResetToken);
        }

        stored.User.PasswordHash = _passwordHasher.HashPassword(stored.User, request.NewPassword);
        stored.UsedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);

        // A password reset must invalidate every existing session.
        await _tokenService.RevokeAllAsync(stored.UserId, UserTokenType.Refresh, cancellationToken);
        await _tokenService.RevokeAllAsync(stored.UserId, UserTokenType.PasswordReset, cancellationToken);

        return Result.Success();
    }

    /// <summary>Revokes all refresh tokens so other sessions must login again.</summary>
    public async Task<Result> ChangePasswordAsync(int userId, ChangePasswordRequest request, CancellationToken cancellationToken = default)
    {
        var user = await _context.Users.FindAsync([userId], cancellationToken);
        if (user is null ||
            _passwordHasher.VerifyHashedPassword(user, user.PasswordHash, request.CurrentPassword) == PasswordVerificationResult.Failed)
        {
            return Result.Failure(UserErrors.InvalidCurrentPassword);
        }

        user.PasswordHash = _passwordHasher.HashPassword(user, request.NewPassword);
        await _context.SaveChangesAsync(cancellationToken);
        await _tokenService.RevokeAllAsync(userId, UserTokenType.Refresh, cancellationToken);

        return Result.Success();
    }

    private async Task<string> IssueConfirmationAsync(AppUser user, CancellationToken cancellationToken)
    {
        await _tokenService.RevokeAllAsync(user.Id, UserTokenType.EmailConfirmation, cancellationToken);
        var issued = await _tokenService.IssueAsync(
            user.Id, UserTokenType.EmailConfirmation, TimeSpan.FromHours(_emailOptions.ConfirmationTtlHours), cancellationToken: cancellationToken);
        return issued.Value;
    }

    private async Task<bool> TrySendConfirmationEmailAsync(AppUser user, string token, CancellationToken cancellationToken)
    {
        var body = EmailBodyBuilder.GenerateEmailBody("EmailConfirmation", new Dictionary<string, string>
        {
            ["{{name}}"] = user.DisplayName,
            ["{{action_url}}"] = BuildLink("confirm-email", user.Email, token),
            ["{{ttl_hours}}"] = _emailOptions.ConfirmationTtlHours.ToString()
        });

        return await TrySendAsync(user.Email, "Confirm your email", body, cancellationToken);
    }

    /// <summary>Sends an email; a delivery failure is logged and reported as false instead of a 500.</summary>
    private async Task<bool> TrySendAsync(string email, string subject, string body, CancellationToken cancellationToken)
    {
        try
        {
            await _emailSender.SendEmailAsync(email, subject, body, cancellationToken);
            return true;
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            _logger.LogError(ex, "Could not send '{Subject}' to {Email}", subject, email);
            return false;
        }
    }

    private async Task<AuthResponse> IssueSessionAsync(AppUser user, CancellationToken cancellationToken)
    {
        var (accessToken, expiresAt) = _jwtProvider.GenerateToken(user);
        var refresh = await _tokenService.IssueAsync(
            user.Id, UserTokenType.Refresh, TimeSpan.FromDays(_jwtOptions.RefreshTokenDays), Guid.NewGuid(), cancellationToken);

        return new AuthResponse(accessToken, "Bearer", expiresAt, refresh.Value, refresh.ExpiresAt, user.Adapt<UserResponse>());
    }

    private string BuildLink(string page, string email, string token)
        => $"{_frontendOptions.BaseUrl.TrimEnd('/')}/{page}?email={Uri.EscapeDataString(email)}&token={Uri.EscapeDataString(token)}";

    private static string Normalize(string email) => email.Trim().ToUpperInvariant();
}
