using System.Security.Cryptography;
using System.Text;

namespace GradProject.ScannerApi.Helpers;

/// <summary>
/// Stable identity of a finding across scans. Query string values, attack payloads and evidence
/// change from run to run, so only category, rule, URL path and parameter name are used.
/// </summary>
public static class FindingFingerprint
{
    public static string Compute(Finding finding)
    {
        var rule = finding.ZapPluginId?.ToString() ?? finding.AlertName.Trim().ToLowerInvariant();
        var key = string.Join('|',
            finding.Category,
            finding.Source,
            rule,
            NormalizeUrl(finding.Url),
            (finding.Param ?? string.Empty).Trim().ToLowerInvariant());

        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(key)));
    }

    private static string NormalizeUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return string.Empty;
        }

        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri))
        {
            return url.Trim().ToLowerInvariant();
        }

        var path = uri.AbsolutePath.TrimEnd('/');
        return $"{uri.Scheme}://{uri.IdnHost}:{uri.Port}{path}".ToLowerInvariant();
    }
}
