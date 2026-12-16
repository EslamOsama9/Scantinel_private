using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace GradProject.ScannerApi.Services;

/// <summary>Sends every email through SMTP. Configure Smtp:* in user-secrets or environment variables.</summary>
public sealed class EmailService(IOptions<MailSettings> mailSettings, ILogger<EmailService> logger) : IEmailSender
{
    private readonly MailSettings _mailSettings = mailSettings.Value;
    private readonly ILogger<EmailService> _logger = logger;

    public async Task SendEmailAsync(string email, string subject, string htmlMessage, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(_mailSettings.Host) || string.IsNullOrWhiteSpace(_mailSettings.From))
        {
            throw new InvalidOperationException("Smtp:Host and Smtp:From must be configured to send email.");
        }

        var message = new MimeMessage
        {
            Sender = MailboxAddress.Parse(_mailSettings.From),
            Subject = subject,
            Body = new BodyBuilder { HtmlBody = htmlMessage }.ToMessageBody()
        };
        message.From.Add(MailboxAddress.Parse(_mailSettings.From));
        message.To.Add(MailboxAddress.Parse(email));

        // EnableSsl keeps the old System.Net.Mail meaning: implicit TLS on 465, STARTTLS otherwise.
        var socketOptions = !_mailSettings.EnableSsl
            ? SecureSocketOptions.None
            : _mailSettings.Port == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls;

        using var smtp = new SmtpClient();
        await smtp.ConnectAsync(_mailSettings.Host, _mailSettings.Port, socketOptions, cancellationToken);

        if (!string.IsNullOrEmpty(_mailSettings.User))
        {
            await smtp.AuthenticateAsync(_mailSettings.User, _mailSettings.Password, cancellationToken);
        }

        await smtp.SendAsync(new SendRequest(message), cancellationToken);
        await smtp.DisconnectAsync(true, cancellationToken);

        _logger.LogInformation("Sent '{Subject}' to {Email}", subject, email);
    }
}
