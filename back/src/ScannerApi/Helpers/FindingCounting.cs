using System.Linq.Expressions;

namespace GradProject.ScannerApi.Helpers;

/// <summary>
/// Likely false positives are kept and shown apart, but not counted as findings. Confirming one
/// (or accepting/fixing it) is the user saying it is real, so it counts again.
/// </summary>
public static class FindingCounting
{
    public static readonly Expression<Func<Finding, bool>> IsCounted = f =>
        f.Verification != FindingVerification.LikelyFalsePositive ||
        (f.Status != FindingStatus.Open && f.Status != FindingStatus.FalsePositive);

    private static readonly Func<Finding, bool> Compiled = IsCounted.Compile();

    public static bool Counts(Finding finding) => Compiled(finding);
}
