using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace GradProject.ScannerApi.Persistence;

/// <summary>
/// Every time is saved in UTC, but SQL Server does not keep that fact. Marking it again on reading makes the
/// API send times with a "Z", so the browser shows them in the visitor's own time zone.
/// </summary>
public sealed class UtcDateTimeConverter()
    : ValueConverter<DateTime, DateTime>(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
