namespace CareFlow.Core.DTOs;

public record CreateAppointmentRequest(Guid DoctorId, DateTime SlotStartUtc);
public record AppointmentResponse(Guid Id, Guid DoctorId, string DoctorName, DateTime SlotStartUtc, string Status, int? QueueToken);
public record CreateDoctorRequest(string FullName, string Specialty, string Department, int ConsultationMinutes = 30);
public record CreateSlotRequest(DateTime SlotStartUtc);
