import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { Appointment } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="section-heading">
      <h1>My appointments</h1>
      <span class="live-badge" [class.online]="realtime.connected()">
        {{ realtime.connected() ? '● Live updates' : '○ Connecting...' }}
      </span>
    </div>

    @if (error) { <p class="error">{{ error }}</p> }
    @if (!items.length && !error) {
      <p class="muted">No appointments found yet. Browse doctors to book one.</p>
    }

    <div class="stack">
      @for (a of items; track a.id) {
        <article class="list-card">
          <div>
            <h3>{{ a.doctorName }}</h3>
            <p style="margin:4px 0">{{ a.slotStartUtc | date:'medium' }}</p>
            <div class="doc-meta" style="margin-top:8px">
              <span class="pill" [attr.data-status]="a.status">{{ a.status }}</span>
              @if (a.queueToken) { <span>Queue token: <strong>#{{ a.queueToken }}</strong></span> }
            </div>
          </div>
          <div class="action-row">
            <button type="button" class="secondary" (click)="selectedTicket = a">Ticket pass</button>
            @if (a.status === 'Booked' || a.status === 'CheckedIn') {
              <button type="button" class="danger" (click)="cancel(a.id)">Cancel</button>
            }
          </div>
        </article>
      }
    </div>

    @if (selectedTicket; as t) {
      <div class="modal-backdrop" (click)="selectedTicket = null">
        <div class="ticket-card" (click)="$event.stopPropagation()">
          <p class="eyebrow">CAREFLOW APPOINTMENT PASS</p>
          <h2>Token #{{ t.queueToken }}</h2>
          <p><strong>Patient:</strong> {{ auth.currentUser()?.fullName }}</p>
          <p><strong>Doctor:</strong> {{ t.doctorName }}</p>
          <p><strong>Date & Time:</strong> {{ t.slotStartUtc | date:'fullDate' }} · {{ t.slotStartUtc | date:'shortTime' }}</p>
          <p><strong>Status:</strong> {{ t.status }}</p>
          <p class="muted" style="font-size:12px">Reference ID: {{ t.id }}</p>
          <div class="action-row" style="margin-top:16px">
            <button type="button" class="primary" (click)="printTicket()">Print / Save PDF</button>
            <button type="button" class="secondary" (click)="selectedTicket = null">Close</button>
          </div>
        </div>
      </div>
    }
  `
})
export class AppointmentsComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  auth = inject(AuthService);
  realtime = inject(QueueRealtimeService);

  items: Appointment[] = [];
  selectedTicket: Appointment | null = null;
  error = '';
  private sub?: Subscription;

  ngOnInit() {
    this.realtime.start();
    this.sub = this.realtime.updates$.subscribe(() => this.load());
    this.load();
  }

  ngOnDestroy() {
    this.sub?.unsubscribe();
  }

  load() {
    this.api.myAppointments().subscribe({
      next: x => this.items = x,
      error: e => this.error = e.error?.message ?? 'Could not load appointments.'
    });
  }

  cancel(id: string) {
    if (!confirm('Cancel this appointment?')) return;
    this.api.cancel(id).subscribe({
      next: () => this.load(),
      error: e => this.error = e.error?.message ?? 'Cancellation failed.'
    });
  }

  printTicket() {
    window.print();
  }
}
