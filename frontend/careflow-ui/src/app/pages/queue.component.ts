import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { QueueResponse } from '../core/models';

@Component({
  standalone: true,
  imports: [DatePipe],
  template: `
    <div class="section-heading">
      <div>
        <h1>Today's live queue</h1>
        <p class="muted" style="margin:4px 0 0">Updates automatically via SignalR whenever appointments or statuses change.</p>
      </div>
      <span class="live-badge" [class.online]="realtime.connected()">
        {{ realtime.connected() ? '● Live SignalR' : '○ Connecting...' }}
      </span>
    </div>

    @if (error) { <p class="error">{{ error }}</p> }

    @if (data) {
      <section class="now-serving">
        <div>
          <p class="eyebrow">NOW SERVING</p>
          @if (data.nowServing; as current) {
            <h2>Token #{{ current.queueToken }} · {{ current.doctor }}</h2>
            <p class="muted" style="margin:4px 0 0">
              {{ current.slotStartUtc | date:'shortTime' }}
              @if (current.patient) { · {{ current.patient }} }
            </p>
          } @else {
            <h2>Waiting for next consultation</h2>
            <p class="muted" style="margin:4px 0 0">No patient is currently inside a consultation room.</p>
          }
        </div>
        <div class="waiting-pill">
          <span>Patients waiting</span>
          <strong>{{ data.waitingCount }}</strong>
        </div>
      </section>

      <div class="stack" style="margin-top:20px">
        @for (item of data.items; track item.id) {
          <article class="list-card">
            <div>
              <h3>{{ item.doctor }}</h3>
              <p style="margin:4px 0">
                {{ item.slotStartUtc | date:'shortTime' }}
                @if (item.patient) { · <strong>{{ item.patient }}</strong> }
              </p>
              <span class="pill" [attr.data-status]="item.status">{{ item.status }}</span>
            </div>
            <div class="token">#{{ item.queueToken }}</div>
          </article>
        }
        @if (!data.items.length && !error) {
          <p class="muted">No active queue entries for today.</p>
        }
      </div>
    }
  `
})
export class QueueComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  realtime = inject(QueueRealtimeService);

  data: QueueResponse | null = null;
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
    this.api.queue().subscribe({
      next: res => this.data = res,
      error: () => this.error = 'Could not load the queue.'
    });
  }
}
