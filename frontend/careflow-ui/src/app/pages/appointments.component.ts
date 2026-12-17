import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { AuthService } from '../core/auth.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { Appointment } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="section-heading">
      <div>
        <h1>My appointments</h1>
        <p class="muted" style="margin:4px 0 0">Track visit progress, print your token pass, or cancel upcoming bookings.</p>
      </div>
      <span class="live-badge" [class.online]="realtime.connected()">
        <span class="pulse-dot"></span>
        {{ realtime.connected() ? 'Live updates' : 'Connecting...' }}
      </span>
    </div>

    <div class="tabs">
      <button type="button" class="chip" [class.active]="filter === 'all'" (click)="filter = 'all'">All ({{ items.length }})</button>
      <button type="button" class="chip" [class.active]="filter === 'active'" (click)="filter = 'active'">Upcoming & Active</button>
      <button type="button" class="chip" [class.active]="filter === 'past'" (click)="filter = 'past'">Completed & Cancelled</button>
    </div>

    @if (error) { <p class="error">{{ error }}</p> }
    @if (!filteredItems().length && !error) {
      <section class="panel" style="text-align:center; padding:38px">
        <p class="muted" style="margin-bottom:14px">No appointments match this view yet.</p>
        <a class="hero-btn-primary" routerLink="/">Browse doctors &amp; book</a>
      </section>
    }

    <div class="stack">
      @for (a of filteredItems(); track a.id) {
        <article class="list-card">
          <div style="display:flex; gap:16px; align-items:flex-start">
            <div class="date-badge">
              <span>{{ a.slotStartUtc | date:'MMM' }}</span>
              <strong>{{ a.slotStartUtc | date:'d' }}</strong>
            </div>
            <div>
              <h3>{{ a.doctorName }}</h3>
              <p class="muted" style="margin:3px 0 8px; font-size:14px">{{ a.slotStartUtc | date:'EEEE, MMM d, y · shortTime' }}</p>
              <div class="chip-row">
                <span class="pill" [attr.data-status]="a.status">{{ a.status }}</span>
                @if (a.queueToken) {
                  <span style="font-size:13px">Queue token: <strong>#{{ a.queueToken }}</strong></span>
                }
              </div>

              @if (a.status !== 'Cancelled' && a.status !== 'NoShow') {
                <div class="stepper">
                  <span class="step-dot" [class.done]="stepIndex(a.status) > 0" [class.current]="stepIndex(a.status) === 0">Booked</span>
                  <span class="step-dot" [class.done]="stepIndex(a.status) > 1" [class.current]="stepIndex(a.status) === 1">Checked In</span>
                  <span class="step-dot" [class.done]="stepIndex(a.status) > 2" [class.current]="stepIndex(a.status) === 2">In Consultation</span>
                  <span class="step-dot" [class.done]="stepIndex(a.status) >= 3">Completed</span>
                </div>
              }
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
          <div style="display:flex; justify-content:space-between; align-items:center">
            <span class="eyebrow">CAREFLOW DIGITAL PASS</span>
            <span class="pill" [attr.data-status]="t.status">{{ t.status }}</span>
          </div>
          <h2 style="margin:14px 0 4px; font-size:34px; color:var(--brand-dark)">Token #{{ t.queueToken }}</h2>
          <p class="muted" style="margin:0; font-size:13px">Please arrive 10 minutes before your scheduled slot.</p>

          <div class="ticket-divider"></div>

          <div class="ticket-grid">
            <div><span>Patient</span><strong>{{ auth.currentUser()?.fullName }}</strong></div>
            <div><span>Specialist</span><strong>{{ t.doctorName }}</strong></div>
            <div><span>Date</span><strong>{{ t.slotStartUtc | date:'mediumDate' }}</strong></div>
            <div><span>Time</span><strong>{{ t.slotStartUtc | date:'shortTime' }}</strong></div>
          </div>

          <div class="ticket-divider"></div>
          <p class="muted" style="font-size:11px; margin:0">Ref: {{ t.id }}</p>

          <div class="action-row" style="margin-top:16px">
            <button type="button" class="primary" style="flex:1; margin-top:0" (click)="printTicket()">Print / Save PDF</button>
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
  filter: 'all' | 'active' | 'past' = 'all';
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

  filteredItems(): Appointment[] {
    if (this.filter === 'active') {
      return this.items.filter(x => x.status === 'Booked' || x.status === 'CheckedIn' || x.status === 'InConsultation');
    }
    if (this.filter === 'past') {
      return this.items.filter(x => x.status === 'Completed' || x.status === 'Cancelled' || x.status === 'NoShow');
    }
    return this.items;
  }

  stepIndex(status: string): number {
    const order = ['Booked', 'CheckedIn', 'InConsultation', 'Completed'];
    return order.indexOf(status);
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
