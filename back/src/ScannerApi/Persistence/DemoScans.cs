using System.Security.Cryptography;
using static GradProject.ScannerApi.Entities.FindingVerification;
using static GradProject.ScannerApi.Entities.VulnerabilityCategory;

namespace GradProject.ScannerApi.Persistence;

/// <summary>
/// Made-up scans for the two demo accounts. Together they show every feature: all 8 categories,
/// each re-test result, one issue on many pages, triage decisions and a rescan to compare with.
/// The websites do not exist, so these scans cannot be repeated.
/// The dashboard shows the same data from front/src/demo/demoData.ts; keep the two in step.
/// </summary>
public static class DemoScans
{
    private const string Shop = "http://shop.example.com/";
    private const string Api = "http://api.example.com/";
    private const string Legacy = "http://legacy.example.com/";
    private const string NewFeature = "http://new-feature.example.com/";
    private const string Blog = "http://blog.example.com/";
    private const string BobPortal = "http://bob-portal.example.com/";

    public static readonly string[] Targets = [Shop, Api, Legacy, NewFeature, BobPortal];

    /// <summary>The websites of both accounts. The blog is left unverified to show the ownership check.</summary>
    public static List<Target> CreateWebsites(int aliceId, int bobId) =>
    [
        Website(aliceId, Legacy, daysAgo: 12, TargetVerificationMethod.File),
        Website(aliceId, Shop, daysAgo: 11, TargetVerificationMethod.File),
        Website(aliceId, Api, daysAgo: 6, TargetVerificationMethod.Dns),
        Website(aliceId, NewFeature, daysAgo: 1, TargetVerificationMethod.Dns),
        Website(aliceId, Blog, daysAgo: 1, verifiedVia: null),
        Website(bobId, BobPortal, daysAgo: 3, TargetVerificationMethod.File)
    ];

    public static List<ScanJob> Create(int aliceId, int bobId, List<Target> websites)
    {
        var shopBefore = Completed(aliceId, Shop, daysAgo: 8);
        shopBefore.Findings.AddRange([.. ShopFindings(shopBefore), .. ShopFindingsFixedLater(shopBefore)]);

        var shopAfter = Completed(aliceId, Shop, daysAgo: 1);
        shopAfter.Findings.AddRange([.. ShopFindings(shopAfter), .. ShopFindingsAddedLater(shopAfter)]);
        Triage(shopAfter, "SQL Injection", FindingStatus.Confirmed, "Checked with the product page team. Fix planned for the next release.");
        Triage(shopAfter, "Cookie without SameSite Attribute", FindingStatus.AcceptedRisk, "The payment provider needs this cookie on its own pages.");

        var api = Completed(aliceId, Api, daysAgo: 4);
        api.Findings.AddRange(ApiFindings(api));

        var legacy = NewJob(aliceId, Legacy, ScanJobStatus.Failed, daysAgo: 10);
        legacy.Progress = 2;
        legacy.Error = "Scanner error 'internal_error': scan could not be configured.";

        // Left Pending deliberately: cancelling can be tried on it.
        var pending = NewJob(aliceId, NewFeature, ScanJobStatus.Pending, daysAgo: 0);

        var bob = Completed(bobId, BobPortal, daysAgo: 2);
        bob.Findings.AddRange(BobFindings(bob));

        List<ScanJob> jobs = [legacy, shopBefore, api, bob, shopAfter, pending];
        foreach (var job in jobs.Where(j => j.Status == ScanJobStatus.Completed))
        {
            Summarise(job);
        }
        foreach (var job in jobs)
        {
            job.TargetId = websites.Single(w => w.UserId == job.UserId && w.Url == job.TargetUrl).Id;
        }
        return jobs;
    }

    // ---------------- findings ----------------

    private static IEnumerable<Finding> ShopFindings(ScanJob job)
    {
        yield return Found(job, SqlInjection, 40018, "SQL Injection", "High", "shop/product?id=3%20AND%201%3D1%20--%20", "id",
            "3 AND 1=1 -- ", null, Verified,
            "The database evaluates conditions typed in \"id\": a true condition returns the normal page and a false one changes it.", 89);
        yield return Found(job, SqlInjection, 40019, "SQL Injection - MySQL (Time Based)", "High",
            "shop/category?name=shoes%20and%200%20in%20%28select%20sleep%285%29%20%29%20--%20", "name",
            "shoes and 0 in (select sleep(5) ) -- ", null, LikelyFalsePositive,
            "The database did not wait when told to. The scanner probably met a slow answer.", 89);
        yield return Found(job, CrossSiteScripting, 40012, "Cross Site Scripting (Reflected)", "High",
            "shop/search?q=%3CscrIpt%3Ealert%281%29%3B%3C%2FscRipt%3E", "q", "<scrIpt>alert(1);</scRipt>", "<scrIpt>alert(1);</scRipt>", Verified,
            "A made-up tag sent in \"q\" became part of the page without being encoded, so a visitor's browser would run injected code.", 79);
        yield return Found(job, CrossSiteScripting, 40012, "Cross Site Scripting (Reflected)", "High",
            "shop/track?order=%3CscrIpt%3Ealert%281%29%3B%3C%2FscRipt%3E", "order", "<scrIpt>alert(1);</scRipt>", null, LikelyFalsePositive,
            "The page shows the value of \"order\" encoded as text, so it cannot run.", 79);
        yield return Found(job, PathTraversal, 6, "Path Traversal", "High", "shop/invoice?file=..%2F..%2F..%2F..%2Fetc%2Fpasswd", "file",
            "../../../../etc/passwd", "root:x:0:0", Verified,
            "The website returned the content of the server's passwd file through \"file\", and nothing for a file that does not exist.", 22);
        yield return Found(job, DirectoryListing, 0, "Directory Browsing", "Medium", "shop/uploads/", null, null, "Index of /uploads/", Verified,
            "The folder still shows its list of files, and a random folder answers differently (HTTP 404).", 548);
        yield return Found(job, SensitiveFileExposure, 40034, ".env Information Leak", "High", "shop/.env", null, null, "APP_KEY=demo", Verified,
            "The file opens and contains settings written as KEY=value. A random file name answers differently (HTTP 404).", 215);
        yield return Found(job, SensitiveFileExposure, 40035, "Hidden File Found", "Medium", "shop/phpinfo.php", null, null, "HTTP/1.1 200 OK", LikelyFalsePositive,
            "The website gives the same answer for a random file name that does not exist.", 538);

        foreach (var page in new[] { "shop/", "shop/product", "shop/search", "shop/cart", "shop/login", "shop/contact" })
        {
            yield return Found(job, SecurityHeadersMisconfiguration, 10038, "Content Security Policy (CSP) Header Not Set", "Medium", page, null, null, null, Verified,
                "Requested the page again: it has no Content-Security-Policy, in the headers or in a META tag.", 693);
        }
        foreach (var page in new[] { "shop/", "shop/product", "shop/cart", "shop/login" })
        {
            yield return Found(job, SecurityHeadersMisconfiguration, 10020, "Missing Anti-clickjacking Header", "Medium", page, "x-frame-options", null, null, Verified,
                "Requested the page again: it has neither X-Frame-Options nor a CSP frame-ancestors directive.", 1021);
        }
        yield return Found(job, SecurityHeadersMisconfiguration, 10035, "Strict-Transport-Security Header Not Set", "Low", "shop/", null, null, null, LikelyFalsePositive,
            "The page is served over HTTP, where this header has no effect. It only applies to HTTPS.", 319);

        yield return Found(job, InsecureCookieConfiguration, 10010, "Cookie No HttpOnly Flag", "Low", "shop/login", "session", null, "Set-Cookie: session", Verified,
            "The cookie \"session\" was set again without HttpOnly, so scripts can read it.", 1004);
        yield return Found(job, InsecureCookieConfiguration, 10054, "Cookie without SameSite Attribute", "Low", "shop/login", "session", null, "Set-Cookie: session", Verified,
            "The cookie \"session\" was set again without SameSite.", 1275);
        yield return Found(job, AuthenticationMisconfiguration, null, "Login page served over unencrypted HTTP", "High", "shop/login", null, null,
            "GET /login returned 200 over HTTP without redirecting to HTTPS; password field present: True", Verified,
            "The login form opens over plain HTTP, without a redirect to HTTPS.", 319);
        yield return Found(job, AuthenticationMisconfiguration, 40023, "Possible Username Enumeration", "Info", "shop/login", "email", null, null, NeedsReview,
            "Checking this needs a real account and a login, which the automatic re-test does not do.", 204);
    }

    private static IEnumerable<Finding> ShopFindingsFixedLater(ScanJob job)
    {
        yield return Found(job, SensitiveFileExposure, 40035, "Hidden File Found", "Medium", "shop/.git/HEAD", null, null, "HTTP/1.1 200 OK", Verified,
            "The file opens and contains the current Git branch. A random file name answers differently (HTTP 404).", 538);
        yield return Found(job, SecurityHeadersMisconfiguration, 10098, "Cross-Domain Misconfiguration", "Medium", "shop/cart", null, null, "Access-Control-Allow-Origin: *", Verified,
            "The page sends Access-Control-Allow-Origin: *, so any website can read it.", 264);
    }

    private static IEnumerable<Finding> ShopFindingsAddedLater(ScanJob job)
    {
        yield return Found(job, CrossSiteScripting, 40014, "Cross Site Scripting (Persistent)", "High", "shop/reviews", "comment",
            "</p><scrIpt>alert(1);</scRipt><p>", null, Verified,
            "The code the scanner saved earlier is still in the page as a real script, so every visitor would run it.", 79);
        yield return Found(job, SensitiveFileExposure, 10095, "Backup File Disclosure", "Medium", "shop/price-list.bak", null, null, null, NeedsReview,
            "The file opens, but its content does not clearly show that it is sensitive.", 530);
    }

    private static IEnumerable<Finding> ApiFindings(ScanJob job)
    {
        yield return Found(job, PathTraversal, 6, "Path Traversal", "High", "api/files?name=..%2F..%2F..%2Fetc%2Fpasswd", "name",
            "../../../etc/passwd", null, LikelyFalsePositive,
            "Asking for passwd through \"name\" does not return the content of that file.", 22);
        yield return Found(job, SqlInjection, 40018, "SQL Injection", "High", "api/orders", "customerId", "7 OR 1=1 -- ", null, NeedsReview,
            "Found on a POST request. It was not repeated, because that could change data on the website.", 89, "POST");
        yield return Found(job, SecurityHeadersMisconfiguration, 10098, "Cross-Domain Misconfiguration", "Medium", "api/status", null, null, "Access-Control-Allow-Origin: *", Verified,
            "The page sends Access-Control-Allow-Origin: *, so any website can read it.", 264);
        foreach (var page in new[] { "api/status", "api/products", "api/version" })
        {
            yield return Found(job, SecurityHeadersMisconfiguration, 10021, "X-Content-Type-Options Header Missing", "Low", page, "x-content-type-options", null, null, Verified,
                "Requested the page again: the X-Content-Type-Options header is missing.", 693);
        }
    }

    private static IEnumerable<Finding> BobFindings(ScanJob job)
    {
        yield return Found(job, SqlInjection, 40019, "SQL Injection - MySQL (Time Based)", "High",
            "bob-portal/report?id=1%20and%200%20in%20%28select%20sleep%285%29%20%29%20--%20", "id",
            "1 and 0 in (select sleep(5) ) -- ", null, Verified,
            "The answer is delayed by the time typed in \"id\": 2.1s when asked to wait 2 seconds, 4.1s for 4, and 0.1s for none.", 89);
        yield return Found(job, InsecureCookieConfiguration, 10010, "Cookie No HttpOnly Flag", "Low", "bob-portal/", "sid", null, "Set-Cookie: sid", Verified,
            "The cookie \"sid\" was set again without HttpOnly, so scripts can read it.", 1004);
        yield return Found(job, DirectoryListing, 10033, "Directory Browsing", "Medium", "bob-portal/help/", null, null, "Index of", LikelyFalsePositive,
            "The address opens a normal page, not a list of files.", 548);
        yield return Found(job, SecurityHeadersMisconfiguration, 10063, "Permissions Policy Header Not Set", "Low", "bob-portal/", null, null, null, NeedsReview,
            "The website gave different answers when this was re-tested twice.", 693);
    }

    // ---------------- building blocks ----------------

    private static readonly Dictionary<VulnerabilityCategory, (string Description, string Solution)> Texts = new()
    {
        [SqlInjection] = ("What is typed in this parameter becomes part of a database query, so an attacker could read or change the database.",
            "Use parameterized queries. Never build SQL from user input."),
        [CrossSiteScripting] = ("Text from the request or the database is put in the page as code, so an attacker could run scripts in a visitor's browser.",
            "HTML-encode output for the place it is printed in, and add a Content-Security-Policy."),
        [PathTraversal] = ("The parameter is used as a file path, so an attacker could read files outside the website's folder.",
            "Resolve the path against a fixed folder and refuse anything outside it."),
        [SecurityHeadersMisconfiguration] = ("The page does not send a header that turns on a browser protection.",
            "Send the missing security header from the web server for every page."),
        [InsecureCookieConfiguration] = ("A cookie is sent without a flag that protects it.",
            "Set HttpOnly, Secure and SameSite on session cookies."),
        [DirectoryListing] = ("The server shows the list of files in this folder to anyone.",
            "Turn off directory browsing in the web server."),
        [SensitiveFileExposure] = ("A file that is not meant for visitors can be opened.",
            "Remove the file from the website's folder or block it in the web server."),
        [AuthenticationMisconfiguration] = ("The way this page handles logins can expose accounts.",
            "Redirect HTTP to HTTPS, enable HSTS, and use the same message for every failed login.")
    };

    private static Finding Found(
        ScanJob job, VulnerabilityCategory category, int? rule, string name, string risk, string path, string? param,
        string? attack, string? evidence, FindingVerification verification, string detail, int cwe, string method = "GET")
    {
        // "shop/cart" is the page /cart of http://shop.example.com.
        var slash = path.IndexOf('/');
        var host = $"{path[..slash]}.example.com";
        var url = $"http://{host}{path[slash..]}";
        var source = rule is null ? "custom" : "zap";
        return new Finding
        {
            Category = category,
            Source = source,
            ZapPluginId = rule,
            AlertName = name,
            Risk = risk,
            Confidence = "Medium",
            Url = url,
            Param = param,
            Attack = attack,
            Evidence = evidence,
            Description = Texts[category].Description,
            Solution = Texts[category].Solution,
            Reference = $"https://cwe.mitre.org/data/definitions/{cwe}.html",
            CweId = cwe,
            RequestHeader = $"{method} {url} HTTP/1.1\r\nHost: {host}\r\n",
            RawAlertJson = JsonSerializer.Serialize(new { source, pluginId = rule, alert = name, url, param, risk, evidence }),
            CreatedAt = job.FinishedAt ?? job.CreatedAt,
            Verification = verification,
            VerificationDetail = detail,
            VerifiedAt = job.FinishedAt
        };
    }

    private static void Triage(ScanJob job, string name, FindingStatus status, string note)
    {
        foreach (var finding in job.Findings.Where(f => f.AlertName == name))
        {
            finding.Status = status;
            finding.Note = note;
            finding.StatusUpdatedAt = job.FinishedAt;
        }
    }

    private static Target Website(int userId, string url, int daysAgo, TargetVerificationMethod? verifiedVia)
    {
        var created = DateTime.UtcNow.AddDays(-daysAgo).AddHours(-1);
        DateTime? verified = verifiedVia is null ? null : created.AddMinutes(10);
        return new Target
        {
            UserId = userId,
            Host = new Uri(url).Host,
            Url = url,
            VerificationToken = "scantinel-verify=" + Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16)),
            VerifiedAt = verified,
            VerifiedVia = verifiedVia,
            LastCheckedAt = verified,
            CreatedAt = created
        };
    }

    private static ScanJob NewJob(int userId, string url, ScanJobStatus status, int daysAgo)
    {
        var created = DateTime.UtcNow.AddDays(-daysAgo).AddMinutes(-7);
        return new ScanJob
        {
            UserId = userId,
            TargetUrl = url,
            Status = status,
            CreatedAt = created,
            StartedAt = status == ScanJobStatus.Pending ? null : created.AddSeconds(1),
            FinishedAt = status == ScanJobStatus.Pending ? null : created.AddMinutes(status == ScanJobStatus.Failed ? 1 : 6)
        };
    }

    private static ScanJob Completed(int userId, string url, int daysAgo)
    {
        var job = NewJob(userId, url, ScanJobStatus.Completed, daysAgo);
        job.Progress = 100;
        return job;
    }

    private static void Summarise(ScanJob job)
    {
        int Count(FindingVerification result) => job.Findings.Count(f => f.Verification == result);

        job.NotesJson = JsonSerializer.Serialize(new[]
        {
            "Demo data: this scan is an example and the website does not exist",
            $"Findings stored: {job.Findings.Count}",
            $"Re-tested every finding: {Count(Verified)} verified, {Count(LikelyFalsePositive)} likely false positive(s), {Count(NeedsReview)} need manual review"
        });

        var counted = job.Findings.Where(FindingCounting.Counts).ToList();
        job.SummaryJson = JsonSerializer.Serialize(new
        {
            total = counted.Count,
            perCategory = counted.GroupBy(f => f.Category.ToString()).ToDictionary(g => g.Key, g => g.Count())
        });
    }
}
