namespace CareFlow.Core.Entities;

public class DoctorSlot
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid DoctorId { get; set; }
    public Doctor? Doctor { get; set; }
    public DateTime StartUtc { get; set; }
    public bool IsBlocked { get; set; }
}
