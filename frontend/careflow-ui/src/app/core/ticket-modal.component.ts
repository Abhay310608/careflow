import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import * as QRCode from 'qrcode';
import { Appointment } from './models';
import { getDoctorInitials, getDoctorVisual } from './doctor-media';

@Component({
  selector: 'app-ticket-modal',
  standalone: true,
  imports: [DatePipe, RouterLink],
  template: `
    @if (ticket; as t) {
      <div class="modal-backdrop" (click)="close.emit()">
        <div class="ticket-pass" (click)="$event.stopPropagation()">
          <!-- Authentic Clinic Header Strip -->
          <div class="ticket-pass-head">
            <div style="display:flex; align-items:center; gap:10px">
              <span class="ticket-seal" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>
                </svg>
              </span>
              <div>
                <strong style="display:block; font-size:13px; letter-spacing:0.06em; text-transform:uppercase">CareFlow Medical Center</strong>
                <span style="font-size:11px; color:#99f6e4">Verified Outpatient Appointment E-Pass</span>
              </div>
            </div>
            <span class="pill" [attr.data-status]="t.status">{{ t.status }}</span>
          </div>

          @if (justBooked) {
            <div class="ticket-confirmed-bar">
              <span>✓ Appointment confirmed &amp; slot locked</span>
              <strong>Pass #{{ shortCode(t.id) }}</strong>
            </div>
          }

          <!-- Token + Scannable QR Code -->
          <div class="ticket-pass-hero">
            <div>
              <span class="ticket-label">Queue Token</span>
              <div class="ticket-token-num">#{{ t.queueToken ?? '--' }}</div>
              <div class="ticket-stamp">VERIFIED PASS</div>
              <p class="muted" style="margin:6px 0 0; font-size:12px">
                Arrive 10 minutes early at<br /><strong>{{ visual(t.doctorName).wing }}</strong>
              </p>
            </div>

            <div class="qr-frame">
              @if (qrDataUrl) {
                <img [src]="qrDataUrl" alt="Appointment QR Verification Code" />
              } @else {
                <div class="qr-loading">QR</div>
              }
              <span>SCAN AT CHECK-IN</span>
            </div>
          </div>

          <!-- Perforated Tear Line with Edge Notches -->
          <div class="ticket-perforation" aria-hidden="true"></div>

          <!-- Structured Clinical Stub -->
          <div class="ticket-pass-body">
            <div class="ticket-doc-strip">
              @if (visual(t.doctorName).photo; as photo) {
                <img class="avatar-sm" [src]="photo" [alt]="t.doctorName" />
              } @else {
                <div class="avatar-sm" style="display:grid;place-items:center;background:#e6f4f3;color:#095e5e;font-weight:800">
                  {{ initials(t.doctorName) }}
                </div>
              }
              <div>
                <span class="ticket-label">Attending Specialist</span>
                <strong style="font-size:15px; display:block">{{ t.doctorName }}</strong>
                <span class="muted" style="font-size:12px">{{ visual(t.doctorName).wing }}</span>
              </div>
            </div>

            <div class="ticket-grid" style="margin-top:14px">
              <div><span>Patient Name</span><strong>{{ patientName || 'CareFlow Patient' }}</strong></div>
              <div><span>Pass ID</span><strong>CF-{{ shortCode(t.id) }}</strong></div>
              <div><span>Appointment Date</span><strong>{{ t.slotStartUtc | date:'EEE, MMM d, y' }}</strong></div>
              <div><span>Reporting Time</span><strong>{{ t.slotStartUtc | date:'shortTime' }}</strong></div>
            </div>

            <!-- Genuine Pass Barcode Footer -->
            <div class="ticket-barcode-box">
              <div class="barcode-lines" aria-hidden="true">
                @for (w of barcodeBars; track $index) {
                  <span [style.width.px]="w"></span>
                }
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-top:6px">
                <span class="muted" style="font-size:11px; font-family:monospace; overflow:hidden; text-overflow:ellipsis">
                  REF: {{ t.id }}
                </span>
                <button type="button" class="link-button" (click)="copyRef(t.id)">
                  {{ copied ? 'Copied ✓' : 'Copy Ref' }}
                </button>
              </div>
            </div>

            <div class="action-row" style="margin-top:14px">
              <button type="button" class="primary-sm" style="flex:1; padding:11px 14px" (click)="printPass()">
                Print / Save PDF
              </button>
              <button type="button" class="secondary" (click)="downloadIcs(t)">
                + Calendar
              </button>
              @if (showAppointmentsLink) {
                <a class="secondary" style="padding:10px 12px;border-radius:10px;font-size:13px;font-weight:600" routerLink="/appointments" (click)="close.emit()">
                  My Visits
                </a>
              }
              <button type="button" class="secondary" (click)="close.emit()">Done</button>
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class TicketModalComponent implements OnChanges {
  @Input() ticket: Appointment | null = null;
  @Input() patientName = '';
  @Input() justBooked = false;
  @Input() showAppointmentsLink = false;
  @Output() close = new EventEmitter<void>();

  qrDataUrl = '';
  copied = false;
  barcodeBars = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 3, 2, 1, 2, 1, 3, 2, 1, 2, 1];

  async ngOnChanges(changes: SimpleChanges) {
    if (changes['ticket'] && this.ticket) {
      this.copied = false;
      const t = this.ticket;
      const payload = JSON.stringify({
        clinic: 'CareFlow Medical Center',
        pass: `CF-${this.shortCode(t.id)}`,
        id: t.id,
        token: t.queueToken,
        patient: this.patientName || 'Patient',
        doctor: t.doctorName,
        slotUtc: t.slotStartUtc,
        status: t.status
      });
      try {
        this.qrDataUrl = await QRCode.toDataURL(payload, {
          width: 128,
          margin: 1,
          color: { dark: '#0f172a', light: '#ffffff' }
        });
      } catch {
        this.qrDataUrl = '';
      }
    }
  }

  visual(doctorName: string) { return getDoctorVisual(doctorName); }
  initials(doctorName: string) { return getDoctorInitials(doctorName); }
  shortCode(id: string) { return (id || '').replace(/-/g, '').slice(0, 8).toUpperCase(); }

  copyRef(id: string) {
    navigator.clipboard?.writeText(id).catch(() => {});
    this.copied = true;
    setTimeout(() => { this.copied = false; }, 2000);
  }

  downloadIcs(t: Appointment) {
    const start = new Date(t.slotStartUtc);
    const end = new Date(start.getTime() + 30 * 60000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CareFlow Clinic//Appointment//EN',
      'BEGIN:VEVENT',
      `UID:${t.id}@careflow.clinic`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:CareFlow Visit - ${t.doctorName} (Token #${t.queueToken ?? '-'})`,
      `DESCRIPTION:Pass ID CF-${this.shortCode(t.id)} | Ref: ${t.id}`,
      `LOCATION:${this.visual(t.doctorName).wing}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `careflow-token-${t.queueToken ?? 'visit'}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  printPass() {
    window.print();
  }
}
