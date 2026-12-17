import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { Appointment, Doctor, DoctorSlot } from '../core/models';
import { getDoctorInitials, getDoctorVisual } from '../core/doctor-media';
import { TicketModalComponent } from '../core/ticket-modal.component';

@Component({
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, TicketModalComponent],
  template: `
    <section class="hero-split">
      <div>
        <span class="eyebrow">● Live Queue &amp; Instant Booking</span>
        <h1>Healthcare appointments, made simpler.</h1>
        <p class="hero-lead">
          Browse verified clinic specialists, pick a real-time slot, and track your queue token live without waiting at the desk.
        </p>
        <div class="hero-actions">
          @if (auth.isLoggedIn) {
            <a class="hero-btn-primary" routerLink="/appointments">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="4" width="18" height="17" rx="3" stroke="currentColor" stroke-width="2"/>
                <path d="M8 2v4M16 2v4M3 10h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
              My appointments
            </a>
            <a class="hero-btn-ghost" routerLink="/queue">Open live queue</a>
          } @else {
            <a class="hero-btn-primary" routerLink="/register">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
              </svg>
              Book as patient
            </a>
            <a class="hero-btn-ghost" routerLink="/login">Sign in</a>
          }
          <button type="button" class="hero-btn-soft" (click)="scrollToSpecialists()">
            Explore specialists ↓
          </button>
        </div>
      </div>

      <div class="hero-visual">
        <div class="hero-photo-frame">
          <img src="/images/clinic-hero.jpg" alt="CareFlow modern sunlit clinic reception and digital check-in lounge" />
          <div class="hero-photo-overlay">
            <span>CareFlow Medical Center</span>
            <strong>Digital Check-In Lounge &amp; Zero-Wait Queue</strong>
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
      </div>
    </section>

    <section class="gallery-grid" aria-label="Inside CareFlow clinic">
      <article class="gallery-card">
        <div class="gallery-img-wrap">
          <img src="/images/clinic-hero.jpg" alt="Digital kiosk check-in station at CareFlow Clinic" />
          <span class="gallery-badge">Instant Check-In</span>
        </div>
        <div class="gallery-body">
          <div>
            <h3>Smart Reception Lounge</h3>
            <p>Walk in with your CareFlow digital pass and skip front-desk paperwork completely.</p>
          </div>
          <button type="button" class="gallery-btn" (click)="jumpToSchedule(todayStr)">
            Check Today's Slots →
          </button>
        </div>
      </article>

      <article class="gallery-card">
        <div class="gallery-img-wrap">
          <img src="/images/auth-clinic.jpg" alt="Doctor consulting with patient using digital care tablet" />
          <span class="gallery-badge">1-on-1 Care</span>
        </div>
        <div class="gallery-body">
          <div>
            <h3>Dedicated Consultations</h3>
            <p>Transparent 30-minute consultation windows backed by database slot locks.</p>
          </div>
          <a class="gallery-btn" [routerLink]="auth.isLoggedIn ? '/appointments' : '/register'">
            {{ auth.isLoggedIn ? 'View My Visits →' : 'Create Patient Profile →' }}
          </a>
        </div>
      </article>

      <article class="gallery-card">
        <div class="gallery-img-wrap">
          <img src="/images/clinic-diagnostic.jpg" alt="Bright cardiology and neurology diagnostic clinic wing" />
          <span class="gallery-badge">Specialty Wings</span>
        </div>
        <div class="gallery-body">
          <div>
            <h3>Diagnostics &amp; Specialty Care</h3>
            <p>Cardiology, Neurology, Dermatology, and General Medicine under one roof.</p>
          </div>
          <button type="button" class="gallery-btn" (click)="jumpToDepartment('Cardiology')">
            View Cardiology →
          </button>
        </div>
      </article>
    </section>

    <div class="quick-bar" aria-label="Quick scheduling shortcuts">
      <div class="chip-row">
        <button type="button" class="quick-btn highlight" (click)="setPresetDate(todayStr)">
          📅 Today's Schedule
        </button>
        <button type="button" class="quick-btn" (click)="setPresetDate(tomorrowStr)">
          🌅 Tomorrow's Schedule
        </button>
        <button type="button" class="quick-btn" (click)="selectDepartment('')">
          🩺 All Specialists
        </button>
      </div>
      <button type="button" class="quick-btn" (click)="reloadAllVisibleSlots()">
        ↻ Refresh All Slots
      </button>
    </div>

    <section class="toolbar" id="specialists-section">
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
        <span class="muted" style="font-size:13px">{{ doctors.length }} doctor(s) matching your filter</span>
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
      <p class="success" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px">
        <span>
          {{ message }}
          <a routerLink="/appointments"><strong>View my appointments →</strong></a>
        </span>
        @if (lastBookedTicket) {
          <button type="button" class="primary-sm" (click)="bookedTicket = lastBookedTicket">View QR Ticket</button>
        }
      </p>
    }

    <div class="doctor-grid">
      @for (doctor of doctors; track doctor.id) {
        <article class="doctor-card">
          <div class="doc-header">
            <div class="doc-photo-wrap">
              @if (photoUrl(doctor.fullName) && !photoError[doctor.id]) {
                <img
                  class="doc-photo"
                  [src]="photoUrl(doctor.fullName)"
                  [alt]="doctor.fullName + ' portrait'"
                  (error)="photoError[doctor.id] = true" />
              } @else {
                <div class="avatar">{{ initials(doctor.fullName) }}</div>
              }
              <span class="doc-verified" title="Verified CareFlow Specialist">✓</span>
            </div>
            <div>
              <h3>{{ doctor.fullName }}</h3>
              <p class="muted" style="margin:0; font-size:13px">{{ doctor.specialty }} · {{ visual(doctor.fullName).experience }}</p>
              <p class="doc-wing">{{ visual(doctor.fullName).wing }}</p>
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
              <strong>Slots · {{ selectedDate }}</strong>
              <div class="chip-row" style="gap:4px">
                @if (hasAvailableSlot(doctor.id)) {
                  <button type="button" class="link-button" (click)="pickNextOpenSlot(doctor.id)">
                    Next open
                  </button>
                }
                <button type="button" class="link-button" (click)="loadSlots(doctor.id)">
                  {{ slotsByDoctor[doctor.id] ? 'Refresh' : 'View slots' }}
                </button>
              </div>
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

          <div class="card-cta-row">
            @if (auth.isLoggedIn && auth.currentUser()?.role === 'Patient') {
              @if (selectedSlot[doctor.id]; as chosen) {
                <button type="button" class="primary-sm btn-card-action" (click)="book(doctor)">
                  Book · {{ chosen | date:'shortTime' }}
                </button>
              } @else if (hasAvailableSlot(doctor.id)) {
                <button type="button" class="primary-sm btn-card-action" (click)="pickNextOpenSlot(doctor.id)">
                  Select Next Open Slot
                </button>
              } @else if (selectedDate !== tomorrowStr) {
                <button type="button" class="secondary btn-card-action" (click)="setPresetDate(tomorrowStr)">
                  Check Tomorrow →
                </button>
              } @else {
                <button type="button" class="secondary btn-card-action" (click)="loadSlots(doctor.id)">
                  ↻ Refresh Slots
                </button>
              }
            } @else if (!auth.isLoggedIn) {
              <a class="primary-sm btn-card-action" routerLink="/login">Log in to book</a>
              <a class="secondary btn-card-action" routerLink="/register">Register</a>
            }
            <button type="button" class="secondary" (click)="activeProfile = doctor">
              Profile
            </button>
          </div>
        </article>
      }
    </div>

    <section class="cta-banner">
      <div>
        <span class="eyebrow" style="background:rgba(255,255,255,.14);border-color:rgba(255,255,255,.24);color:#ccfbf1">CareFlow Clinic Portal</span>
        <h2>Ready for a smoother clinic visit?</h2>
        <p>Reserve your time slot online, receive an instant queue token pass, and follow live consultation updates from anywhere.</p>
        <div class="hero-actions">
          @if (auth.isLoggedIn) {
            <a class="hero-btn-ghost" routerLink="/appointments">My Appointments</a>
            <a class="auth-ghost-btn" routerLink="/queue">Live Queue Board</a>
          } @else {
            <a class="hero-btn-ghost" routerLink="/register">Create Patient Account</a>
            <a class="auth-ghost-btn" routerLink="/login">Sign In</a>
          }
          <button type="button" class="auth-ghost-btn" (click)="scrollToTop()">↑ Top</button>
        </div>
      </div>
      <div class="cta-banner-img">
        <img src="/images/auth-clinic.jpg" alt="CareFlow clinician discussing digital schedule with patient" />
      </div>
    </section>

    @if (activeProfile; as doc) {
      <div class="modal-backdrop" (click)="activeProfile = null">
        <div class="ticket-card" style="max-width:520px" (click)="$event.stopPropagation()">
          <div class="doc-header">
            <div class="doc-photo-wrap">
              @if (photoUrl(doc.fullName) && !photoError[doc.id]) {
                <img class="doc-photo" [src]="photoUrl(doc.fullName)" [alt]="doc.fullName" />
              } @else {
                <div class="avatar">{{ initials(doc.fullName) }}</div>
              }
              <span class="doc-verified">✓</span>
            </div>
            <div>
              <h2 style="font-size:22px; margin:0">{{ doc.fullName }}</h2>
              <p class="muted" style="margin:3px 0 0; font-size:13px">{{ doc.specialty }} · {{ doc.department }}</p>
              <p class="doc-wing">{{ visual(doc.fullName).wing }} · {{ visual(doc.fullName).experience }}</p>
            </div>
          </div>

          <p style="font-size:14px; color:var(--ink-soft); line-height:1.55; margin:12px 0">
            {{ visual(doc.fullName).bio }}
          </p>

          <div class="ticket-divider"></div>

          <div class="slots-header">
            <strong>Available slots · {{ selectedDate }}</strong>
            <div class="chip-row" style="gap:6px">
              <button type="button" class="chip" [class.active]="selectedDate === todayStr" (click)="setPresetDate(todayStr)">Today</button>
              <button type="button" class="chip" [class.active]="selectedDate === tomorrowStr" (click)="setPresetDate(tomorrowStr)">Tomorrow</button>
            </div>
          </div>

          @if (slotsByDoctor[doc.id]; as modalSlots) {
            @if (modalSlots.length) {
              <div class="slot-grid" style="margin-bottom:14px">
                @for (slot of modalSlots; track slot.id) {
                  <button
                    type="button"
                    class="slot-btn"
                    [class.selected]="selectedSlot[doc.id] === slot.startUtc"
                    [disabled]="!slot.isAvailable"
                    (click)="selectedSlot[doc.id] = slot.startUtc">
                    {{ slot.startUtc | date:'shortTime' }}
                  </button>
                }
              </div>
            } @else {
              <p class="muted" style="font-size:13px; margin:8px 0 14px">No slots available on {{ selectedDate }}.</p>
            }
          }

          <div class="action-row">
            @if (auth.isLoggedIn && auth.currentUser()?.role === 'Patient') {
              @if (selectedSlot[doc.id]; as chosen) {
                <button type="button" class="primary" style="flex:1; margin-top:0" (click)="book(doc); activeProfile = null">
                  Confirm booking · {{ chosen | date:'shortTime' }}
                </button>
              } @else if (hasAvailableSlot(doc.id)) {
                <button type="button" class="primary" style="flex:1; margin-top:0" (click)="pickNextOpenSlot(doc.id)">
                  Select Next Open Slot
                </button>
              } @else {
                <button type="button" class="secondary" style="flex:1" (click)="setPresetDate(tomorrowStr)">
                  Check Tomorrow's Slots
                </button>
              }
            } @else if (!auth.isLoggedIn) {
              <a class="primary-sm btn-card-action" routerLink="/login" (click)="activeProfile = null">Log in to book</a>
              <a class="secondary btn-card-action" routerLink="/register" (click)="activeProfile = null">Create account</a>
            }
            <button type="button" class="secondary" (click)="activeProfile = null">Close</button>
          </div>
        </div>
      </div>
    }

    <app-ticket-modal
      [ticket]="bookedTicket"
      [patientName]="auth.currentUser()?.fullName || ''"
      [justBooked]="true"
      [showAppointmentsLink]="true"
      (close)="bookedTicket = null" />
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
  photoError: Record<string, boolean> = {};
  activeProfile: Doctor | null = null;
  bookedTicket: Appointment | null = null;
  lastBookedTicket: Appointment | null = null;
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

  photoUrl(fullName: string): string | null {
    return getDoctorVisual(fullName).photo;
  }

  visual(fullName: string) {
    return getDoctorVisual(fullName);
  }

  initials(fullName: string): string {
    return getDoctorInitials(fullName);
  }

  availableCount(slots: DoctorSlot[]): number {
    return slots.filter(s => s.isAvailable).length;
  }

  hasAvailableSlot(doctorId: string): boolean {
    return (this.slotsByDoctor[doctorId] ?? []).some(s => s.isAvailable);
  }

  pickNextOpenSlot(doctorId: string) {
    const first = (this.slotsByDoctor[doctorId] ?? []).find(s => s.isAvailable);
    if (first) this.selectedSlot[doctorId] = first.startUtc;
  }

  totalAvailableSlots(): number {
    return Object.values(this.slotsByDoctor).reduce((sum, list) => sum + this.availableCount(list), 0);
  }

  scrollToSpecialists() {
    document.getElementById('specialists-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  jumpToSchedule(dateStr: string) {
    this.setPresetDate(dateStr);
    this.scrollToSpecialists();
  }

  jumpToDepartment(dept: string) {
    this.selectDepartment(dept);
    this.scrollToSpecialists();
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
    const requestedDate = this.selectedDate;
    this.api.doctorSlots(doctorId, requestedDate).subscribe({
      next: slots => {
        if (this.selectedDate === requestedDate) {
          this.slotsByDoctor[doctorId] = slots;
        }
      },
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
        this.lastBookedTicket = a;
        this.bookedTicket = a;
        delete this.selectedSlot[doctor.id];
        this.loadSlots(doctor.id);
      },
      error: e => this.error = e.error?.message ?? 'Booking failed.'
    });
  }
}
