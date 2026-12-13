import { Component, inject, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ApiService } from '../core/api.service';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <h1>Today's queue</h1>
    <p class="muted">Queue information is refreshed when you reload this page.</p>
    @if (error) { <p class="error">{{ error }}</p> }
    <div class="stack">
      @for (item of items; track item.id) {
        <article class="list-card">
          <div><h3>{{ item.doctor }}</h3><p>{{ item.slotStartUtc | date:'shortTime' }}</p></div>
          <div class="token">#{{ item.queueToken }}</div>
        </article>
      }
      @if (!items.length && !error) { <p class="muted">No active queue entries for today.</p> }
    </div>
  `
})
export class QueueComponent implements OnInit {
  private api = inject(ApiService);
  items: any[] = []; error = '';
  ngOnInit() {
    this.api.queue().subscribe({
      next: x => this.items = x,
      error: () => this.error = 'Could not load the queue.'
    });
  }
}
