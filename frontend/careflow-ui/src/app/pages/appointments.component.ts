import { Component, inject, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../core/api.service';
import { Appointment } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <h1>My appointments</h1>
    @if (error) { <p class="error">{{ error }}</p> }
    @if (!items.length && !error) { <p class="muted">No appointments found yet. Browse doctors to book one.</p> }
    <div class="stack">
      @for (a of items; track a.id) {
        <article class="list-card">
          <div><h3>{{ a.doctorName }}</h3><p>{{ a.slotStartUtc | date:'medium' }}</p>
            <span class="pill">{{ a.status }}</span>
            @if (a.queueToken) { <p>Queue token: <strong>#{{ a.queueToken }}</strong></p> }
          </div>
          @if (a.status === 'Booked') { <button class="danger" (click)="cancel(a.id)">Cancel</button> }
        </article>
      }
    </div>
  `
})
export class AppointmentsComponent implements OnInit {
  private api = inject(ApiService);
  items: Appointment[] = []; error = '';
  ngOnInit() { this.load(); }
  load() {
    this.api.myAppointments().subscribe({
      next: x => this.items = x,
      error: e => this.error = e.error?.message ?? 'Could not load appointments.'
    });
  }
  cancel(id: string) {
    if (!confirm('Cancel this appointment?')) return;
    this.api.cancel(id).subscribe({ next: () => this.load(), error: () => this.error = 'Cancellation failed.' });
  }
}
