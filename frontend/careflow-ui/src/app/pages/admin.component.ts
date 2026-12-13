import { Component, inject, OnInit } from '@angular/core';
import { ApiService } from '../core/api.service';

@Component({
  standalone: true,
  template: `
    <h1>Admin overview</h1>
    @if (error) { <p class="error">{{ error }}</p> }
    @if (summary) {
      <div class="stats">
        <article><span>Patients</span><strong>{{ summary.patients }}</strong></article>
        <article><span>Active doctors</span><strong>{{ summary.doctors }}</strong></article>
        <article><span>Today's appointments</span><strong>{{ summary.todayAppointments }}</strong></article>
      </div>
    }
    <p class="muted">Doctor and appointment administration endpoints are protected by the Admin role.</p>
  `
})
export class AdminComponent implements OnInit {
  private api = inject(ApiService);
  summary: any = null; error = '';
  ngOnInit() {
    this.api.adminSummary().subscribe({
      next: x => this.summary = x,
      error: () => this.error = 'Admin access is required, or the API is unavailable.'
    });
  }
}
