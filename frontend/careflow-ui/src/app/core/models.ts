export interface AuthResponse {
  token: string;
  fullName: string;
  email: string;
  role: string;
}

export interface Doctor {
  id: string;
  fullName: string;
  specialty: string;
  department: string;
  consultationMinutes: number;
  isActive?: boolean;
}

export interface DoctorSlot {
  id: string;
  startUtc: string;
  isAvailable: boolean;
  isBlocked: boolean;
}

export interface Appointment {
  id: string;
  doctorId: string;
  doctorName: string;
  slotStartUtc: string;
  status: string;
  queueToken: number | null;
}

export interface QueueItem {
  id: string;
  queueToken: number | null;
  doctor: string;
  consultationMinutes?: number;
  patient: string | null;
  slotStartUtc: string;
  status: string;
}

export interface QueueResponse {
  nowServing: QueueItem | null;
  waitingCount: number;
  items: QueueItem[];
}

export interface AdminAppointment {
  id: string;
  patient: string;
  patientEmail: string;
  doctor: string;
  department: string;
  slotStartUtc: string;
  status: string;
  queueToken: number | null;
}

export interface AdminSummary {
  patients: number;
  doctors: number;
  todayAppointments: number;
  checkedInToday: number;
  inConsultationToday: number;
  completedToday: number;
  cancelledToday: number;
  byDepartment: { department: string; count: number }[];
}

export interface AuditLogEntry {
  id: string;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAtUtc: string;
}
