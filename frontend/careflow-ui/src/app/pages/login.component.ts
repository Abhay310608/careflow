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
          <h2 style="margin-top:16px">Seamless clinic check-in &amp; live queue tracking.</h2>
          <p>Sign in to manage upcoming visits, download your digital token pass, and watch real-time waiting room updates.</p>
        </div>
        <ul class="auth-list">
          <li>✓ Instant daily queue token generation</li>
          <li>✓ Database-backed zero double-booking</li>
          <li>✓ Live SignalR status updates</li>
        </ul>
      </aside>

      <section class="form-card auth-card">
        <h1 style="font-size:28px; margin-top:0">Welcome back</h1>
        <p class="muted" style="margin-top:0">Log in to manage your clinic appointments.</p>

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
          <button class="primary" [disabled]="busy">{{ busy ? 'Signing in...' : 'Log in' }}</button>
        </form>

        <p class="muted" style="margin:18px 0 0; font-size:14px">
          New to CareFlow? <a routerLink="/register"><strong>Create a patient account</strong></a>
        </p>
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
      next: () => this.router.navigateByUrl('/'),
      error: e => {
        this.error = e.error?.message ?? 'Login failed. Check the API and credentials.';
        this.busy = false;
      }
    });
  }
}
