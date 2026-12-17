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
          <span class="eyebrow" style="background:rgba(255,255,255,.12);border-color:rgba(255,255,255,.22);color:#ccfbf1">Patient Portal</span>
          <h2>Book a specialist in under 30 seconds.</h2>
          <p>Create your CareFlow patient profile to reserve clinic slots and receive an instant digital queue token pass.</p>
        </div>

        <div class="auth-photo-box">
          <img src="/images/clinic-hero.jpg" alt="CareFlow sunlit clinic reception lounge and digital check-in" />
          <div class="auth-photo-caption">Modern Reception Lounge · Zero Desk Paperwork</div>
        </div>

        <div>
          <ul class="auth-list">
            <li>✓ Pick from verified clinic time slots</li>
            <li>✓ Printable appointment ticket pass</li>
            <li>✓ Cancel anytime to release the slot</li>
          </ul>
          <div class="auth-aside-actions" style="margin-top:14px">
            <a class="auth-ghost-btn" routerLink="/">← Browse Doctors</a>
            <a class="auth-ghost-btn" routerLink="/login">Sign In Instead →</a>
          </div>
        </div>
      </aside>

      <section class="form-card auth-card">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px">
          <span class="pill">Free Registration</span>
          <a class="link-button" routerLink="/">← Back to clinic</a>
        </div>
        <h1 style="font-size:28px; margin:0 0 6px">Create patient account</h1>
        <p class="muted" style="margin:0 0 12px">Free patient registration with instant slot booking access.</p>

        <form (ngSubmit)="submit()">
          <label>Full name
            <input name="name" placeholder="e.g. Asha Sharma" [(ngModel)]="name" required />
          </label>
          <label>Email address
            <input name="email" type="email" placeholder="you@example.com" [(ngModel)]="email" required />
          </label>
          <label>Password (min. 8 characters)
            <div class="pw-wrap">
              <input name="password" [type]="showPw ? 'text' : 'password'" placeholder="At least 8 characters" [(ngModel)]="password" minlength="8" required />
              <button type="button" class="pw-toggle" (click)="showPw = !showPw">{{ showPw ? 'Hide' : 'Show' }}</button>
            </div>
          </label>
          @if (error) { <p class="error">{{ error }}</p> }
          <button class="primary" [disabled]="busy">{{ busy ? 'Creating account...' : 'Create account & Book →' }}</button>
        </form>

        <div class="card-cta-row" style="margin-top:16px">
          <a class="secondary btn-card-action" routerLink="/login">Already registered? Log in</a>
          <a class="secondary btn-card-action" routerLink="/">Browse specialists</a>
        </div>
      </section>
    </div>
  `
})
export class RegisterComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  name = '';
  email = '';
  password = '';
  error = '';
  busy = false;
  showPw = false;

  submit() {
    this.busy = true;
    this.error = '';
    this.auth.register(this.name, this.email, this.password).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: e => {
        this.error = e.error?.message ?? 'Registration failed.';
        this.busy = false;
      }
    });
  }
}
