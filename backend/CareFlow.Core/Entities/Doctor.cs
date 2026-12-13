namespace CareFlow.Core.Entities;

public class Doctor
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string FullName { get; set; } = "";
    public string Specialty { get; set; } = "";
    public string Department { get; set; } = "";
    public int ConsultationMinutes { get; set; } = 30;
    public bool IsActive { get; set; } = true;
}
