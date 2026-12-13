import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="form-card">
      <h1>Create patient account</h1>
      <form (ngSubmit)="submit()">
        <label>Full name<input name="name" [(ngModel)]="name" required /></label>
        <label>Email<input name="email" type="email" [(ngModel)]="email" required /></label>
        <label>Password<input name="password" type="password" [(ngModel)]="password" minlength="8" required /></label>
        @if (error) { <p class="error">{{ error }}</p> }
        <button class="primary" [disabled]="busy">Create account</button>
      </form>
      <p>Already registered? <a routerLink="/login">Log in</a></p>
    </section>
  `
})
export class RegisterComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  name = ''; email = ''; password = ''; error = ''; busy = false;

  submit() {
    this.busy = true; this.error = '';
    this.auth.register(this.name, this.email, this.password).subscribe({
      next: () => this.router.navigateByUrl('/'),
      error: e => { this.error = e.error?.message ?? 'Registration failed.'; this.busy = false; }
    });
  }
}
