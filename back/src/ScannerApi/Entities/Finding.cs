namespace GradProject.ScannerApi.Entities;

/// <summary>Triage state set by the user. New findings start Open.</summary>
public enum FindingStatus
{
    Open,
    Confirmed,
    FalsePositive,
    AcceptedRisk,
    Fixed
}

/// <summary>
/// What the automatic re-test after the scan concluded. It never changes the user's triage
/// (<see cref="FindingStatus"/>): the system suggests, the user decides.
/// </summary>
public enum FindingVerification
{
    /// <summary>Found before re-testing existed, or the scan stopped before it ran.</summary>
    NotChecked,

    /// <summary>The problem showed up again and the evidence is in VerificationDetail.</summary>
    Verified,

    /// <summary>The site answered normally and the problem was not there.</summary>
    LikelyFalsePositive,

    /// <summary>The re-test could not decide; a person has to look.</summary>
    NeedsReview
}

/// <summary>
/// A stored finding. Always belongs to one of the 8 in-scope categories.
/// Original ZAP alert data is preserved (both mapped fields and <see cref="RawAlertJson"/>).
/// </summary>
public sealed class Finding
{
    public int Id { get; set; }
    public int ScanJobId { get; set; }
    public ScanJob? ScanJob { get; set; }

    public VulnerabilityCategory Category { get; set; }

    /// <summary>"zap" for ZAP alerts, "custom" for backend custom checks.</summary>
    public string Source { get; set; } = string.Empty;

    /// <summary>ZAP plugin/alert ID (null for custom checks).</summary>
    public int? ZapPluginId { get; set; }

    public string AlertName { get; set; } = string.Empty;
    public string? Risk { get; set; }
    public string? Confidence { get; set; }
    public string? Url { get; set; }
    public string? Param { get; set; }
    public string? Attack { get; set; }
    public string? Evidence { get; set; }
    public string? Description { get; set; }
    public string? Solution { get; set; }
    public string? Reference { get; set; }
    public int? CweId { get; set; }
    public int? WascId { get; set; }
    public int? MessageId { get; set; }

    // Evidence traffic (truncated), fetched from ZAP for zap findings.
    public string? RequestHeader { get; set; }
    public string? RequestBody { get; set; }
    public string? ResponseHeader { get; set; }
    public string? ResponseBody { get; set; }

    /// <summary>Original, unmodified ZAP alert JSON (or custom-check evidence JSON).</summary>
    public string RawAlertJson { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    /// <summary>
    /// Identifies the same issue across scans of one website: category, rule, URL path (no query) and parameter.
    /// Set automatically when the finding is saved.
    /// </summary>
    public string Fingerprint { get; set; } = string.Empty;

    public FindingStatus Status { get; set; } = FindingStatus.Open;
    public string? Note { get; set; }
    public DateTime? StatusUpdatedAt { get; set; }

    public FindingVerification Verification { get; set; } = FindingVerification.NotChecked;

    /// <summary>One sentence for the user: what was re-tested and what came back.</summary>
    public string? VerificationDetail { get; set; }
    public DateTime? VerifiedAt { get; set; }
}
