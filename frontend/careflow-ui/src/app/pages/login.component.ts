import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="auth-shell">
      <aside class="auth-aside">
        <div>
          <span class="eyebrow" style="background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.22);color:#ccfbf1">CareFlow ClinicOS</span>
          <h2>Seamless clinic check-in &amp; live queue tracking.</h2>
          <p>Sign in to manage upcoming visits, download your digital token pass, and watch real-time waiting room updates.</p>
        </div>

        <div class="auth-photo-box">
          <img src="/images/auth-clinic.jpg" alt="Doctor consulting with patient using digital CareFlow tablet" />
          <div class="auth-photo-caption">Verified CareFlow Specialists · Digital Care &amp; Live Queue</div>
        </div>

        <div>
          <ul class="auth-list">
            <li>✓ Instant daily queue token generation</li>
            <li>✓ Database-backed zero double-booking</li>
            <li>✓ Live SignalR status updates</li>
          </ul>
          <div class="auth-aside-actions" style="margin-top:14px">
            <a class="auth-ghost-btn" routerLink="/">← Browse Doctors</a>
            <a class="auth-ghost-btn" routerLink="/register">Create Patient Account →</a>
          </div>
        </div>
      </aside>

      <section class="form-card auth-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
          <span class="pill">Patient &amp; Admin Access</span>
          <a class="link-button" routerLink="/">← Back to clinic</a>
        </div>
        <h1 style="font-size:28px; margin:0 0 6px">Welcome back</h1>
        <p class="muted" style="margin:0 0 12px">Log in to manage your clinic appointments and live tokens.</p>

        <form (ngSubmit)="submit()">
          <label>Email address
            <input name="email" type="email" placeholder="you@example.com" [(ngModel)]="email" required />
          </label>
          <label>Password
            <div class="pw-wrap">
              <input name="password" [type]="showPw ? 'text' : 'password'" placeholder="Enter your password" [(ngModel)]="password" required />
              <button type="button" class="pw-toggle" (click)="showPw = !showPw">{{ showPw ? 'Hide' : 'Show' }}</button>
            </div>
          </label>
          @if (error) { <p class="error">{{ error }}</p> }
          <button class="primary" [disabled]="busy">{{ busy ? 'Signing in...' : 'Log in to CareFlow →' }}</button>
        </form>

        <div class="card-cta-row" style="margin-top:16px">
          <a class="secondary btn-card-action" routerLink="/register">Create patient account</a>
          <a class="secondary btn-card-action" routerLink="/">Browse specialists</a>
        </div>
      </section>
    </div>
  `
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  email = '';
  password = '';
  error = '';
  busy = false;
  showPw = false;

  submit() {
    this.busy = true;
    this.error = '';
    this.auth.login(this.email, this.password).subscribe({
      next: res => this.router.navigateByUrl(res.role === 'Admin' ? '/admin' : '/'),
      error: e => {
        this.error = e.error?.message ?? 'Login failed. Check the API and credentials.';
        this.busy = false;
      }
    });
  }
}
