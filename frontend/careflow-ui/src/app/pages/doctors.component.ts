import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { Doctor, DoctorSlot } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink],
  template: `
    <section class="hero">
      <div>
        <p class="eyebrow">SMART CLINIC EXPERIENCE</p>
        <h1>Healthcare appointments, made simpler.</h1>
        <p class="muted">Search specialists, pick an available time slot, and follow your queue token in real time.</p>
      </div>
    </section>

    <section class="toolbar">
      <input
        class="search-input"
        type="search"
        placeholder="Search doctor, specialty, or department..."
        [(ngModel)]="searchTerm"
        (ngModelChange)="loadDoctors()" />
      <div class="chip-row">
        @for (dept of departments; track dept) {
          <button
            type="button"
            class="chip"
            [class.active]="selectedDepartment === dept"
            (click)="selectDepartment(dept)">
            {{ dept || 'All departments' }}
          </button>
        }
      </div>
    </section>

    <div class="section-heading">
      <h2>Available doctors</h2>
      <div class="date-pick">
        <label class="inline-label">
          Slots for:
          <input type="date" [(ngModel)]="selectedDate" (ngModelChange)="reloadAllVisibleSlots()" />
        </label>
        <span class="muted">{{ doctors.length }} specialists</span>
      </div>
    </div>

    @if (error) { <p class="error">{{ error }}</p> }
    @if (message) {
      <p class="success">
        {{ message }}
        <a routerLink="/appointments">View my appointments →</a>
      </p>
    }

    <div class="doctor-grid">
      @for (doctor of doctors; track doctor.id) {
        <article class="doctor-card">
          <div class="doc-header">
            <div class="avatar">{{ doctor.fullName.slice(0, 1) }}</div>
            <div>
              <h3>{{ doctor.fullName }}</h3>
              <p class="muted" style="margin:0">{{ doctor.specialty }}</p>
            </div>
          </div>
          <div class="doc-meta">
            <span class="pill">{{ doctor.department }}</span>
            <span class="muted">{{ doctor.consultationMinutes }} min</span>
          </div>

          <div class="slots-block">
            <div class="slots-header">
              <strong>Available slots ({{ selectedDate }})</strong>
              <button type="button" class="link-button" (click)="loadSlots(doctor.id)">
                {{ slotsByDoctor[doctor.id] ? 'Refresh' : 'View slots' }}
              </button>
            </div>

            @if (slotsByDoctor[doctor.id]; as slots) {
              @if (slots.length) {
                <div class="slot-grid">
                  @for (slot of slots; track slot.id) {
                    <button
                      type="button"
                      class="slot-btn"
                      [class.selected]="selectedSlot[doctor.id] === slot.startUtc"
                      [disabled]="!slot.isAvailable"
                      (click)="selectedSlot[doctor.id] = slot.startUtc">
                      {{ slot.startUtc | date:'shortTime' }}
                    </button>
                  }
                </div>
              } @else {
                <p class="muted" style="font-size:13px">No pre-generated slots for this date.</p>
              }
            }
          </div>

          @if (auth.isLoggedIn && auth.currentUser()?.role === 'Patient') {
            <button
              class="primary"
              [disabled]="!selectedSlot[doctor.id]"
              (click)="book(doctor)">
              {{ selectedSlot[doctor.id] ? 'Book selected slot' : 'Select a slot to book' }}
            </button>
          } @else if (!auth.isLoggedIn) {
            <p class="muted" style="margin-top:12px">
              <a routerLink="/login">Log in</a> as a patient to book a slot.
            </p>
          }
        </article>
      }
    </div>
  `
})
export class DoctorsComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private realtime = inject(QueueRealtimeService);
  auth = inject(AuthService);

  doctors: Doctor[] = [];
  departments = ['', 'Cardiology', 'Neurology', 'Dermatology', 'General Medicine'];
  searchTerm = '';
  selectedDepartment = '';
  selectedDate = this.todayLocalString();
  slotsByDoctor: Record<string, DoctorSlot[]> = {};
  selectedSlot: Record<string, string> = {};
  error = '';
  message = '';
  private sub?: Subscription;

  private todayLocalString(): string {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  ngOnInit() {
    this.realtime.start();
    this.sub = this.realtime.updates$.subscribe(evt => {
      if (evt?.doctorId && this.slotsByDoctor[evt.doctorId]) {
        this.loadSlots(evt.doctorId);
      }
    });
    this.loadDoctors();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  selectDepartment(dept: string) {
    this.selectedDepartment = dept;
    this.loadDoctors();
  }

  loadDoctors() {
    this.api.doctors(this.searchTerm, this.selectedDepartment).subscribe({
      next: docs => {
        this.doctors = docs;
        for (const d of docs) this.loadSlots(d.id);
      },
      error: () => this.error = 'Could not load doctors. Is the backend running?'
    });
  }

  loadSlots(doctorId: string) {
    this.api.doctorSlots(doctorId, this.selectedDate).subscribe({
      next: slots => this.slotsByDoctor[doctorId] = slots,
      error: () => {}
    });
  }

  reloadAllVisibleSlots() {
    this.selectedSlot = {};
    for (const d of this.doctors) this.loadSlots(d.id);
  }

  book(doctor: Doctor) {
    const utc = this.selectedSlot[doctor.id];
    if (!utc) {
      this.error = 'Choose an available slot first.';
      return;
    }
    this.api.book(doctor.id, utc).subscribe({
      next: a => {
        this.message = `Booked with ${doctor.fullName}. Your queue token is #${a.queueToken}.`;
        this.error = '';
        delete this.selectedSlot[doctor.id];
        this.loadSlots(doctor.id);
      },
      error: e => this.error = e.error?.message ?? 'Booking failed.'
    });
  }
}
