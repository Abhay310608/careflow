import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../core/api.service';
import { QueueRealtimeService } from '../core/queue-realtime.service';
import { QueueResponse } from '../core/models';
import { getDoctorVisual } from '../core/doctor-media';

@Component({
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    <div class="section-heading">
      <div>
        <h1>Today's live queue</h1>
        <p class="muted" style="margin:4px 0 0">Updates automatically via SignalR whenever appointments or statuses change.</p>
      </div>
      <div class="action-row">
        <span class="live-badge" [class.online]="realtime.connected()">
          <span class="pulse-dot"></span>
          {{ realtime.connected() ? 'Live SignalR' : 'Connecting...' }}
        </span>
        <button type="button" class="secondary" (click)="load()">↻ Refresh</button>
        <a class="primary-sm" style="display:inline-flex;align-items:center;padding:10px 14px;border-radius:10px;font-weight:600;font-size:14px" routerLink="/">Book Visit</a>
      </div>
    </div>

    @if (error) {
      <div class="panel" style="margin-bottom:18px">
        <p class="error" style="margin-top:0">{{ error }}</p>
        <div class="hero-actions">
          <a class="hero-btn-primary" routerLink="/login">Sign in to view queue</a>
          <a class="hero-btn-ghost" routerLink="/">Browse Doctors</a>
        </div>
      </div>
    }

    @if (data) {
      <section class="now-serving">
        <div>
          <span class="eyebrow">NOW SERVING</span>
          @if (data.nowServing; as current) {
            <h2>Token #{{ current.queueToken }} · {{ current.doctor }}</h2>
            <p class="muted" style="margin:6px 0 0">
              Scheduled {{ current.slotStartUtc | date:'shortTime' }}
              @if (current.patient) { · {{ current.patient }} }
            </p>
          } @else {
            <h2>Waiting for next consultation</h2>
            <p class="muted" style="margin:6px 0 0">No patient is currently inside a consultation room.</p>
          }
        </div>
        <div class="waiting-pill">
          <span>Patients waiting</span>
          <strong>{{ data.waitingCount }}</strong>
        </div>
      </section>

      <div class="section-heading" style="margin-top:28px">
        <h2>Active queue</h2>
        <span class="muted" style="font-size:13px">{{ data.items.length }} entry(ies) visible</span>
      </div>

      <div class="stack">
        @for (item of data.items; track item.id; let i = $index) {
          <article class="list-card">
            <div style="display:flex; gap:14px; align-items:center">
              @if (photoUrl(item.doctor); as photo) {
                <img class="avatar-sm" [src]="photo" [alt]="item.doctor" />
              }
              <div>
                <h3>{{ item.doctor }}</h3>
                <p class="muted" style="margin:4px 0 8px; font-size:14px">
                  {{ item.slotStartUtc | date:'shortTime' }}
                  @if (item.patient) { · <strong style="color:var(--ink)">{{ item.patient }}</strong> }
                  @if (item.status !== 'InConsultation') {
                    · Est. wait ~{{ (i + 1) * (item.consultationMinutes ?? 30) }} min
                  }
                </p>
                <span class="pill" [attr.data-status]="item.status">{{ item.status }}</span>
              </div>
            </div>
            <div class="token">#{{ item.queueToken }}</div>
          </article>
        }
        @if (!data.items.length && !error) {
          <section class="panel" style="text-align:center; padding:32px">
            <p class="muted" style="margin:0 0 14px">No active queue entries for today.</p>
            <div class="hero-actions" style="justify-content:center">
              <a class="hero-btn-primary" routerLink="/">Browse Specialists</a>
              <a class="hero-btn-ghost" routerLink="/appointments">My Appointments</a>
            </div>
          </section>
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

  photoUrl(doctorName: string): string | null {
    return getDoctorVisual(doctorName).photo;
  }

  load() {
    this.api.queue().subscribe({
      next: res => {
        this.data = res;
        this.error = '';
      },
      error: () => this.error = 'Sign in to view today\'s live clinic queue.'
    });
  }
}
