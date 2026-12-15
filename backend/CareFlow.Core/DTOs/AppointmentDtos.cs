namespace CareFlow.Core.DTOs;

public record CreateAppointmentRequest(Guid DoctorId, DateTime SlotStartUtc);
public record AppointmentResponse(Guid Id, Guid DoctorId, string DoctorName, DateTime SlotStartUtc, string Status, int? QueueToken);
public record CreateDoctorRequest(string FullName, string Specialty, string Department, int ConsultationMinutes = 30);
public record CreateSlotRequest(DateTime? SlotStartUtc, string? Date, int StartHour = 9, int EndHour = 17, int TzOffsetMinutes = 0);
public record DoctorSlotDto(Guid Id, DateTime StartUtc, bool IsAvailable, bool IsBlocked);
public record UpdateAppointmentStatusRequest(string Status);
