import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { AdminAppointment, AdminSummary, Appointment, AuditLogEntry, Doctor, DoctorSlot, QueueResponse } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = environment.apiUrl;
  private readonly tzOffset = new Date().getTimezoneOffset();

  constructor(private http: HttpClient) {}

  doctors(search?: string, department?: string, includeInactive = false) {
    let params = new HttpParams();
    if (search) params = params.set('search', search);
    if (department) params = params.set('department', department);
    if (includeInactive) params = params.set('includeInactive', 'true');
    return this.http.get<Doctor[]>(`${this.base}/api/doctors`, { params });
  }

  doctorSlots(doctorId: string, date: string) {
    const params = new HttpParams()
      .set('date', date)
      .set('tzOffsetMinutes', this.tzOffset.toString());
    return this.http.get<DoctorSlot[]>(`${this.base}/api/doctors/${doctorId}/slots`, { params });
  }

  createDoctor(payload: { fullName: string; specialty: string; department: string; consultationMinutes: number }) {
    return this.http.post<Doctor>(`${this.base}/api/doctors`, payload);
  }

  generateSlots(doctorId: string, date: string, startHour = 9, endHour = 17) {
    return this.http.post<{ added: number }>(`${this.base}/api/doctors/${doctorId}/slots`, {
      date,
      startHour,
      endHour,
      tzOffsetMinutes: this.tzOffset
    });
  }

  toggleDoctorActive(doctorId: string) {
    return this.http.patch<{ id: string; isActive: boolean }>(`${this.base}/api/doctors/${doctorId}/active`, {});
  }

  myAppointments() {
    return this.http.get<Appointment[]>(`${this.base}/api/appointments/mine`);
  }

  book(doctorId: string, slotStartUtc: string) {
    return this.http.post<Appointment>(`${this.base}/api/appointments`, { doctorId, slotStartUtc });
  }

  updateStatus(id: string, status: string) {
    return this.http.post<Appointment>(`${this.base}/api/appointments/${id}/status`, { status });
  }

  cancel(id: string) {
    return this.http.post<void>(`${this.base}/api/appointments/${id}/cancel`, {});
  }

  queue() {
    const params = new HttpParams().set('tzOffsetMinutes', this.tzOffset.toString());
    return this.http.get<QueueResponse>(`${this.base}/api/queue/today`, { params });
  }

  adminAppointments(search = '', status = '', page = 1, pageSize = 25) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (search) params = params.set('search', search);
    if (status) params = params.set('status', status);
    return this.http.get<{ total: number; page: number; pageSize: number; items: AdminAppointment[] }>(
      `${this.base}/api/admin/appointments`,
      { params }
    );
  }

  adminSummary() {
    const params = new HttpParams().set('tzOffsetMinutes', this.tzOffset.toString());
    return this.http.get<AdminSummary>(`${this.base}/api/admin/summary`, { params });
  }

  auditLogs(limit = 40) {
    return this.http.get<AuditLogEntry[]>(`${this.base}/api/admin/audit-logs?limit=${limit}`);
  }
}
