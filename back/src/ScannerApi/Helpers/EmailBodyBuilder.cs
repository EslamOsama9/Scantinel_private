using System.Net;

namespace GradProject.ScannerApi.Helpers;

public static class EmailBodyBuilder
{
    /// <summary>
    /// Loads Templates/{template}.html and replaces each placeholder key with its HTML-encoded value
    /// (values such as the display name are user-controlled).
    /// </summary>
    public static string GenerateEmailBody(string template, IReadOnlyDictionary<string, string> templateModel)
    {
        var templatePath = Path.Combine(AppContext.BaseDirectory, "Templates", $"{template}.html");
        var body = File.ReadAllText(templatePath);

        foreach (var (key, value) in templateModel)
        {
            body = body.Replace(key, WebUtility.HtmlEncode(value));
        }

        return body;
    }
}
