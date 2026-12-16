namespace GradProject.ScannerApi.Entities;

public enum ScanJobStatus
{
    Pending,
    Configuring,
    Spidering,
    ActiveScanning,
    WaitingPassive,
    CollectingFindings,
    CustomChecks,
    Verifying,
    Completed,
    Failed,
    Cancelled
}

public sealed class ScanJob
{
    public int Id { get; set; }

    /// <summary>Owner of the scan. Used to scope every scan/finding endpoint.</summary>
    public int UserId { get; set; }
    public AppUser? User { get; set; }

    /// <summary>The verified website this scan belongs to. Null for scans created before targets existed.</summary>
    public int? TargetId { get; set; }
    public Target? Target { get; set; }

    public string TargetUrl { get; set; } = string.Empty;
    public ScanJobStatus Status { get; set; } = ScanJobStatus.Pending;
    public int Progress { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? StartedAt { get; set; }
    public DateTime? FinishedAt { get; set; }
    public string? Error { get; set; }

    /// <summary>JSON array of human-readable notes (missing rules, skipped alerts, limitations).</summary>
    public string NotesJson { get; set; } = "[]";

    /// <summary>JSON object: finding counts per category, produced at completion.</summary>
    public string? SummaryJson { get; set; }

    public int? ZapSpiderScanId { get; set; }
    public int? ZapActiveScanId { get; set; }

    public List<Finding> Findings { get; set; } = [];
}
