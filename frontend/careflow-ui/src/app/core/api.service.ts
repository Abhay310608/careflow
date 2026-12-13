import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../environments/environment';
import { Appointment, Doctor } from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly base = environment.apiUrl;
  constructor(private http: HttpClient) {}

  doctors() { return this.http.get<Doctor[]>(`${this.base}/api/doctors`); }
  myAppointments() { return this.http.get<Appointment[]>(`${this.base}/api/appointments/mine`); }
  book(doctorId: string, slotStartUtc: string) {
    return this.http.post<Appointment>(`${this.base}/api/appointments`, { doctorId, slotStartUtc });
  }
  cancel(id: string) { return this.http.post<void>(`${this.base}/api/appointments/${id}/cancel`, {}); }
  queue() { return this.http.get<any[]>(`${this.base}/api/queue/today`); }
  adminSummary() { return this.http.get<any>(`${this.base}/api/admin/summary`); }
}
