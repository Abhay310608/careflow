import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { AdminAppointment, AdminSummary, AuditLogEntry, Doctor } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe, FormsModule],
  template: `
    <div class="section-heading">
      <div>
        <h1>Admin command center</h1>
        <p class="muted" style="margin:4px 0 0">Manage live patient queue transitions, doctors, slots, and audit logs.</p>
      </div>
      <div class="action-row">
        <span class="live-badge" [class.online]="realtime.connected()">
          <span class="pulse-dot"></span>
          {{ realtime.connected() ? 'Live SignalR' : 'Offline' }}
        </span>
        <button type="button" class="secondary" (click)="refreshAll()">↻ Refresh</button>
      </div>
    </div>

    @if (error) { <p class="error">{{ error }}</p> }
    @if (message) { <p class="success">{{ message }}</p> }

    @if (summary) {
      <div class="stats">
        <article><span>Patients</span><strong>{{ summary.patients }}</strong></article>
        <article><span>Active doctors</span><strong>{{ summary.doctors }}</strong></article>
        <article><span>Today active</span><strong>{{ summary.todayAppointments }}</strong></article>
        <article><span>In consultation</span><strong>{{ summary.inConsultationToday }}</strong></article>
        <article><span>Completed today</span><strong>{{ summary.completedToday }}</strong></article>
      </div>

      @if (summary.byDepartment.length) {
        <section class="panel" style="margin-top:20px">
          <h3>Bookings by department</h3>
          <div class="dept-bars">
            @for (d of summary.byDepartment; track d.department) {
              <div class="dept-row">
                <span>{{ d.department }}</span>
                <div class="bar-track"><div class="bar-fill" [style.width.%]="barWidth(d.count)"></div></div>
                <strong>{{ d.count }}</strong>
              </div>
            }
          </div>
        </section>
      }
    }

    <div class="tabs">
      <button type="button" class="chip" [class.active]="tab === 'appointments'" (click)="tab = 'appointments'">
        Queue &amp; Appointments ({{ totalAppointments }})
      </button>
      <button type="button" class="chip" [class.active]="tab === 'doctors'" (click)="tab = 'doctors'">
        Doctors &amp; Slots ({{ doctors.length }})
      </button>
      <button type="button" class="chip" [class.active]="tab === 'audit'" (click)="loadAudit(); tab = 'audit'">
        Audit Log ({{ audit.length }})
      </button>
    </div>

    @if (tab === 'appointments') {
      <section class="panel">
        <div class="toolbar" style="margin-bottom:16px; border:0; padding:0; box-shadow:none">
          <div class="search-wrap">
            <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none">
              <circle cx="11" cy="11" r="7" stroke="currentColor" stroke-width="2"/>
              <path d="M20 20l-3.5-3.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <input class="search-input" type="search" placeholder="Filter by patient, email, or doctor..."
              [(ngModel)]="apptSearch" (ngModelChange)="loadAppointments()" />
          </div>
          <select class="select-input" [(ngModel)]="apptStatus" (ngModelChange)="loadAppointments()">
            <option value="">All statuses</option>
            <option value="Booked">Booked</option>
            <option value="CheckedIn">CheckedIn</option>
            <option value="InConsultation">InConsultation</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
            <option value="NoShow">NoShow</option>
          </select>
        </div>

        <div class="stack">
          @for (a of appointments; track a.id) {
            <article class="list-card">
              <div>
                <h3>#{{ a.queueToken }} · {{ a.patient }} <span class="muted" style="font-weight:500">({{ a.patientEmail }})</span></h3>
                <p class="muted" style="margin:4px 0 8px; font-size:13px">{{ a.doctor }} · {{ a.department }} · {{ a.slotStartUtc | date:'medium' }}</p>
                <span class="pill" [attr.data-status]="a.status">{{ a.status }}</span>
              </div>
              <div class="action-row">
                @if (a.status === 'Booked') {
                  <button type="button" class="secondary" (click)="setStatus(a.id, 'CheckedIn')">Check In</button>
                }
                @if (a.status === 'Booked' || a.status === 'CheckedIn') {
                  <button type="button" class="primary-sm" (click)="setStatus(a.id, 'InConsultation')">Start Consult</button>
                  <button type="button" class="secondary" (click)="setStatus(a.id, 'NoShow')">No Show</button>
                  <button type="button" class="danger" (click)="cancel(a.id)">Cancel</button>
                }
                @if (a.status === 'InConsultation') {
                  <button type="button" class="primary-sm" (click)="setStatus(a.id, 'Completed')">Complete</button>
                }
              </div>
            </article>
          }
          @if (!appointments.length) { <p class="muted">No appointments match the current filter.</p> }
        </div>
      </section>
    }

    @if (tab === 'doctors') {
      <section class="panel">
        <h3>Add new doctor</h3>
        <form class="inline-form" (ngSubmit)="addDoctor()">
          <input name="fullName" placeholder="Dr. Full Name" [(ngModel)]="newDoc.fullName" required />
          <input name="specialty" placeholder="Specialty" [(ngModel)]="newDoc.specialty" required />
          <input name="department" placeholder="Department" [(ngModel)]="newDoc.department" required />
          <input name="minutes" type="number" min="10" max="120" [(ngModel)]="newDoc.consultationMinutes" />
          <button type="submit" class="primary-sm">Add Doctor</button>
        </form>

        <div class="toolbar" style="margin:18px 0 12px; border:0; padding:0; box-shadow:none">
          <label class="inline-label">
            Generate slots for date:
            <input type="date" [(ngModel)]="slotDate" />
          </label>
        </div>

        <div class="stack">
          @for (d of doctors; track d.id) {
            <article class="list-card">
              <div>
                <h3>{{ d.fullName }}</h3>
                <p class="muted" style="margin:4px 0 8px; font-size:13px">{{ d.specialty }} · {{ d.department }} · {{ d.consultationMinutes }} min</p>
                <span class="pill" [attr.data-status]="d.isActive ? 'Booked' : 'Cancelled'">
                  {{ d.isActive ? 'Active' : 'Inactive' }}
                </span>
              </div>
              <div class="action-row">
                <button type="button" class="secondary" (click)="generateSlots(d)">+ Generate 9AM–5PM Slots</button>
                <button type="button" class="danger" (click)="toggleDoctor(d)">
                  {{ d.isActive ? 'Deactivate' : 'Activate' }}
                </button>
              </div>
            </article>
          }
        </div>
      </section>
    }

    @if (tab === 'audit') {
      <section class="panel">
        <h3>Recent audit log</h3>
        <div class="stack" style="margin-top:14px">
          @for (log of audit; track log.id) {
            <article class="list-card">
              <div>
                <div class="chip-row" style="margin-bottom:6px">
                  <span class="pill">{{ log.action }}</span>
                  <span class="muted" style="font-size:12px">{{ log.entityType }} · {{ log.entityId }}</span>
                </div>
                <p style="margin:4px 0">{{ log.details }}</p>
                <small class="muted">{{ log.userEmail || 'system' }} · {{ log.createdAtUtc | date:'medium' }}</small>
              </div>
            </article>
          }
        </div>
      </section>
    }
  `
})
export class AdminComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  realtime = inject(QueueRealtimeService);

  summary: AdminSummary | null = null;
  appointments: AdminAppointment[] = [];
  totalAppointments = 0;
  doctors: Doctor[] = [];
  audit: AuditLogEntry[] = [];

  tab: 'appointments' | 'doctors' | 'audit' = 'appointments';
  apptSearch = '';
  apptStatus = '';
  slotDate = new Date().toISOString().slice(0, 10);
  newDoc = { fullName: '', specialty: '', department: '', consultationMinutes: 30 };

  error = '';
  message = '';
  private sub?: Subscription;

  ngOnInit() {
    this.realtime.start();
    this.sub = this.realtime.updates$.subscribe(() => this.refreshAll());
    this.refreshAll();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  refreshAll() {
    this.api.adminSummary().subscribe({
      next: s => this.summary = s,
      error: () => this.error = 'Admin access is required, or the API is unavailable.'
    });
    this.loadAppointments();
    this.loadDoctors();
    this.loadAudit();
  }

  barWidth(count: number): number {
    const max = Math.max(...(this.summary?.byDepartment.map(x => x.count) ?? [1]), 1);
    return Math.round((count / max) * 100);
  }

  loadAppointments() {
    this.api.adminAppointments(this.apptSearch, this.apptStatus).subscribe({
      next: res => { this.appointments = res.items; this.totalAppointments = res.total; },
      error: () => {}
    });
  }

  loadDoctors() {
    this.api.doctors(undefined, undefined, true).subscribe({
      next: d => this.doctors = d,
      error: () => {}
    });
  }

  loadAudit() {
    this.api.auditLogs().subscribe({
      next: logs => this.audit = logs,
      error: () => {}
    });
  }

  setStatus(id: string, status: string) {
    this.api.updateStatus(id, status).subscribe({
      next: res => {
        this.message = `Token #${res.queueToken} moved to ${res.status}.`;
        this.error = '';
        this.refreshAll();
      },
      error: e => this.error = e.error?.message ?? 'Status update failed.'
    });
  }

  cancel(id: string) {
    this.api.cancel(id).subscribe({
      next: () => {
        this.message = 'Appointment cancelled.';
        this.error = '';
        this.refreshAll();
      },
      error: e => this.error = e.error?.message ?? 'Cancel failed.'
    });
  }

  addDoctor() {
    this.api.createDoctor(this.newDoc).subscribe({
      next: d => {
        this.message = `Added ${d.fullName} with default today & tomorrow slots.`;
        this.newDoc = { fullName: '', specialty: '', department: '', consultationMinutes: 30 };
        this.refreshAll();
      },
      error: e => this.error = e.error?.message ?? 'Could not add doctor.'
    });
  }

  generateSlots(doc: Doctor) {
    this.api.generateSlots(doc.id, this.slotDate).subscribe({
      next: res => {
        this.message = `Generated ${res.added} new slot(s) for ${doc.fullName} on ${this.slotDate}.`;
        this.loadAudit();
      },
      error: e => this.error = e.error?.message ?? 'Could not generate slots.'
    });
  }

  toggleDoctor(doc: Doctor) {
    this.api.toggleDoctorActive(doc.id).subscribe({
      next: () => this.refreshAll(),
      error: e => this.error = e.error?.message ?? 'Toggle failed.'
    });
  }
}
