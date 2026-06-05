using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace IronMind.Api.Services;

public class EmailService(IConfiguration config, ILogger<EmailService> logger)
{
    public async Task SendAsync(string to, string subject, string htmlBody)
    {
        var section = config.GetSection("Email");
        var host = section["SmtpHost"] ?? "smtp.gmail.com";
        var port = int.Parse(section["SmtpPort"] ?? "587");
        var user = section["SmtpUser"] ?? "";
        var password = section["SmtpPassword"] ?? "";
        var fromAddress = section["FromAddress"] ?? user;
        var fromName = section["FromName"] ?? "IronMind RPG";

        if (string.IsNullOrEmpty(user) || string.IsNullOrEmpty(password))
        {
            logger.LogWarning("Email not configured — skipping send to {To}: {Subject}", to, subject);
            return;
        }

        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(fromName, fromAddress));
        message.To.Add(MailboxAddress.Parse(to));
        message.Subject = subject;
        message.Body = new TextPart("html") { Text = htmlBody };

        using var client = new SmtpClient();
        await client.ConnectAsync(host, port, SecureSocketOptions.StartTls);
        await client.AuthenticateAsync(user, password);
        await client.SendAsync(message);
        await client.DisconnectAsync(true);

        logger.LogInformation("Email sent to {To}: {Subject}", to, subject);
    }
}
