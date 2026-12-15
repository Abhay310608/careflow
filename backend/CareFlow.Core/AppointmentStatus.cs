namespace CareFlow.Core;

public static class AppointmentStatus
{
    public const string Booked = "Booked";
    public const string CheckedIn = "CheckedIn";
    public const string InConsultation = "InConsultation";
    public const string Completed = "Completed";
    public const string Cancelled = "Cancelled";
    public const string NoShow = "NoShow";

    public static readonly string[] ActiveQueueStatuses = [Booked, CheckedIn, InConsultation];

    private static readonly Dictionary<string, string[]> AllowedTransitions = new(StringComparer.OrdinalIgnoreCase)
    {
        [Booked] = [CheckedIn, InConsultation, Cancelled, NoShow],
        [CheckedIn] = [InConsultation, Cancelled, NoShow],
        [InConsultation] = [Completed],
        [Completed] = [],
        [Cancelled] = [],
        [NoShow] = []
    };

    public static bool IsValidStatus(string status) => AllowedTransitions.ContainsKey(status);

    public static bool CanTransition(string currentStatus, string targetStatus) =>
        AllowedTransitions.TryGetValue(currentStatus, out var next) &&
        next.Contains(targetStatus, StringComparer.Ordinal);
}
