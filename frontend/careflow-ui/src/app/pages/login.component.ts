import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="form-card">
      <h1>Welcome back</h1>
      <p class="muted">Log in to manage your clinic appointments.</p>
      <form (ngSubmit)="submit()">
        <label>Email<input name="email" type="email" [(ngModel)]="email" required /></label>
        <label>Password<input name="password" type="password" [(ngModel)]="password" required /></label>
        @if (error) { <p class="error">{{ error }}</p> }
        <button class="primary" [disabled]="busy">Log in</button>
      </form>
      <p>New to CareFlow? <a routerLink="/register">Create an account</a></p>
    </section>
  `
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  email = ''; password = ''; error = ''; busy = false;

  submit() {
    this.busy = true; this.error = '';
    this.auth.login(this.email, this.password).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: e => { this.error = e.error?.message ?? 'Login failed. Check the API and credentials.'; this.busy = false; }
    });
  }
}
