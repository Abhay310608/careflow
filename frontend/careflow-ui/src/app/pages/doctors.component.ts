import { Component, inject, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { Doctor } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <section class="hero">
      <div><p class="eyebrow">SMART CLINIC EXPERIENCE</p><h1>Healthcare appointments, made simpler.</h1>
      <p class="muted">Find a specialist, reserve a time and track your queue token.</p></div>
    </section>
    <div class="section-heading"><h2>Available doctors</h2><span class="muted">{{ doctors.length }} specialists</span></div>
    @if (error) { <p class="error">{{ error }}</p> }
    <div class="doctor-grid">
      @for (doctor of doctors; track doctor.id) {
        <article class="doctor-card">
          <div class="avatar">{{ doctor.fullName.slice(0, 1) }}</div>
          <h3>{{ doctor.fullName }}</h3><p>{{ doctor.specialty }}</p>
          <span class="pill">{{ doctor.department }}</span>
          <p class="muted">{{ doctor.consultationMinutes }} minute consultation</p>
          @if (auth.isLoggedIn && auth.currentUser()?.role === 'Patient') {
            <label>Appointment time<input type="datetime-local" [(ngModel)]="times[doctor.id]" /></label>
            <button class="primary" (click)="book(doctor)">Book appointment</button>
          } @else if (!auth.isLoggedIn) {
            <p class="muted">Log in as a patient to book.</p>
          }
        </article>
      }
    </div>
    @if (message) { <p class="success">{{ message }}</p> }
  `
})
export class DoctorsComponent implements OnInit {
  private api = inject(ApiService);
  auth = inject(AuthService);
  doctors: Doctor[] = [];
  times: Record<string, string> = {};
  error = ''; message = '';

  ngOnInit() {
    this.api.doctors().subscribe({
      next: x => this.doctors = x,
      error: () => this.error = 'Could not load doctors. Is the backend running?'
    });
  }

  book(doctor: Doctor) {
    const local = this.times[doctor.id];
    if (!local) { this.error = 'Choose an appointment date and time first.'; return; }
    const utc = new Date(local).toISOString();
    this.api.book(doctor.id, utc).subscribe({
      next: a => { this.message = `Booked with ${doctor.fullName}. Your queue token is ${a.queueToken}.`; this.error = ''; },
      error: e => this.error = e.error?.message ?? 'Booking failed.'
    });
  }
}
