import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/">
        <span class="brand-mark" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
          </svg>
        </span>
        <span>CareFlow</span>
        <span class="brand-tag">Clinic</span>
      </a>

      <nav>
        <a routerLink="/" routerLinkActive="active-link" [routerLinkActiveOptions]="{ exact: true }">Doctors</a>
        @if (auth.isLoggedIn) {
          @if (auth.currentUser()?.role === 'Patient') {
            <a routerLink="/appointments" routerLinkActive="active-link">My appointments</a>
          }
          <a routerLink="/queue" routerLinkActive="active-link">Live queue</a>
          @if (auth.currentUser()?.role === 'Admin') {
            <a routerLink="/admin" routerLinkActive="active-link">Admin</a>
          }
          <div class="user-chip">
            <span class="user-dot">{{ userInitial() }}</span>
            <span class="user-name">{{ auth.currentUser()?.fullName }}</span>
            <span class="role-badge">{{ auth.currentUser()?.role }}</span>
          </div>
          <button type="button" class="nav-logout" (click)="logout()">Log out</button>
        } @else {
          <a routerLink="/login" routerLinkActive="active-link">Log in</a>
          <a class="nav-cta" routerLink="/register">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
            </svg>
            Book Appointment
          </a>
        }
      </nav>
    </header>

    <main class="container"><router-outlet /></main>

    <footer>
      <div class="footer-inner">
        <span><strong>CareFlow</strong> · Smart Clinic Appointment &amp; Queue Management</span>
        <span class="muted">Real-time SignalR Queue · UTC-Safe Scheduling</span>
      </div>
    </footer>
  `
})
export class AppComponent {
  auth = inject(AuthService);
  private router = inject(Router);

  userInitial(): string {
    const name = this.auth.currentUser()?.fullName?.trim() || 'U';
    return name.slice(0, 1).toUpperCase();
  }

  logout() {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }
}
