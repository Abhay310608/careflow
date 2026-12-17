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
    <section class="hero-split">
      <div>
        <span class="eyebrow">● Live Queue &amp; Instant Booking</span>
        <h1>Healthcare appointments, made simpler.</h1>
        <p class="hero-lead">
          Browse verified clinic specialists, pick an available real-time slot, and track your queue token live without waiting at the desk.
        </p>
        <div class="hero-actions">
          @if (auth.isLoggedIn) {
            <a class="hero-btn-primary" routerLink="/appointments">My appointments</a>
            <a class="hero-btn-ghost" routerLink="/queue">Open live queue</a>
          } @else {
            <a class="hero-btn-primary" routerLink="/register">Book as patient</a>
            <a class="hero-btn-ghost" routerLink="/login">Sign in</a>
          }
        </div>
      </div>

      <div class="hero-panel">
        <div class="kpi-mini">
          <span>Specialists</span>
          <strong>{{ doctors.length || 4 }} Active</strong>
        </div>
        <div class="kpi-mini">
          <span>Open slots ({{ selectedDate === todayStr ? 'Today' : selectedDate }})</span>
          <strong>{{ totalAvailableSlots() }} Open</strong>
        </div>
        <div class="kpi-mini">
          <span>Booking guard</span>
          <strong>Zero Overlap</strong>
        </div>
        <div class="kpi-mini">
          <span>Queue mode</span>
          <strong>{{ realtime.connected() ? 'Live Sync' : 'Auto Token' }}</strong>
        </div>
      </div>
    </section>

    <section class="toolbar">
      <div class="search-wrap">
        <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
          <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>
          <path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
        <input
          class="search-input"
          type="search"
          placeholder="Search doctor, specialty, or department..."
          [(ngModel)]="searchTerm"
          (ngModelChange)="loadDoctors()" />
      </div>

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
      <div>
        <h2>Available specialists</h2>
        <span class="muted" style="font-size:13px">{{ doctors.length }} doctors matching your filter</span>
      </div>
      <div class="date-pick">
        <button type="button" class="chip" [class.active]="selectedDate === todayStr" (click)="setPresetDate(todayStr)">Today</button>
        <button type="button" class="chip" [class.active]="selectedDate === tomorrowStr" (click)="setPresetDate(tomorrowStr)">Tomorrow</button>
        <label class="inline-label">
          <input type="date" [(ngModel)]="selectedDate" (ngModelChange)="reloadAllVisibleSlots()" />
        </label>
      </div>
    </div>

    @if (error) { <p class="error">{{ error }}</p> }
    @if (message) {
      <p class="success">
        {{ message }}
        <a routerLink="/appointments"><strong>View my appointments →</strong></a>
      </p>
    }

    <div class="doctor-grid">
      @for (doctor of doctors; track doctor.id) {
        <article class="doctor-card">
          <div class="doc-header">
            <div class="avatar">{{ initials(doctor.fullName) }}</div>
            <div>
              <h3>{{ doctor.fullName }}</h3>
              <p class="muted" style="margin:0; font-size:13px">{{ doctor.specialty }}</p>
            </div>
          </div>

          <div class="doc-meta">
            <div class="chip-row">
              <span class="pill">{{ doctor.department }}</span>
              <span class="muted" style="font-size:12px">{{ doctor.consultationMinutes }} min</span>
            </div>
            @if (slotsByDoctor[doctor.id]; as slots) {
              <span class="open-count" [class.none]="availableCount(slots) === 0">
                {{ availableCount(slots) }} open
              </span>
            }
          </div>

          <div class="slots-block">
            <div class="slots-header">
              <strong>Available slots · {{ selectedDate }}</strong>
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
                <p class="muted" style="font-size:13px; margin:8px 0">No pre-generated slots for this date.</p>
              }
            }
          </div>

          @if (auth.isLoggedIn && auth.currentUser()?.role === 'Patient') {
            <button
              class="primary"
              [disabled]="!selectedSlot[doctor.id]"
              (click)="book(doctor)">
              @if (selectedSlot[doctor.id]; as chosen) {
                Confirm booking · {{ chosen | date:'shortTime' }}
              } @else {
                Select a time slot
              }
            </button>
          } @else if (!auth.isLoggedIn) {
            <p class="muted" style="margin:12px 0 0; font-size:13px">
              <a routerLink="/login"><strong>Log in</strong></a> as a patient to book a slot.
            </p>
          }
        </article>
      }
    </div>
  `
})
export class DoctorsComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  realtime = inject(QueueRealtimeService);
  auth = inject(AuthService);

  doctors: Doctor[] = [];
  departments = ['', 'Cardiology', 'Neurology', 'Dermatology', 'General Medicine'];
  searchTerm = '';
  selectedDepartment = '';
  todayStr = this.formatLocalDate(0);
  tomorrowStr = this.formatLocalDate(1);
  selectedDate = this.todayStr;
  slotsByDoctor: Record<string, DoctorSlot[]> = {};
  selectedSlot: Record<string, string> = {};
  error = '';
  message = '';
  private sub?: Subscription;

  private formatLocalDate(offsetDays: number): string {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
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

  initials(fullName: string): string {
    const parts = fullName.replace(/^dr\.?\s+/i, '').trim().split(/\s+/);
    return parts.slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('') || 'DR';
  }

  availableCount(slots: DoctorSlot[]): number {
    return slots.filter(s => s.isAvailable).length;
  }

  totalAvailableSlots(): number {
    return Object.values(this.slotsByDoctor).reduce((sum, list) => sum + this.availableCount(list), 0);
  }

  selectDepartment(dept: string) {
    this.selectedDepartment = dept;
    this.loadDoctors();
  }

  setPresetDate(date: string) {
    this.selectedDate = date;
    this.reloadAllVisibleSlots();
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
