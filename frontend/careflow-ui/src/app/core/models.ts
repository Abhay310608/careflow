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
}
export interface Appointment {
  id: string;
  doctorId: string;
  doctorName: string;
  slotStartUtc: string;
  status: string;
  queueToken: number | null;
}
