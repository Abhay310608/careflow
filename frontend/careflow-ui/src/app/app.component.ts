import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { AuthService } from './core/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink],
  template: `
    <header class="topbar">
      <a class="brand" routerLink="/">CareFlow</a>
      <nav>
        <a routerLink="/">Doctors</a>
        @if (auth.isLoggedIn) {
          <a routerLink="/appointments">My appointments</a>
          <a routerLink="/queue">Queue</a>
          @if (auth.currentUser()?.role === 'Admin') { <a routerLink="/admin">Admin</a> }
          <button class="link-button" (click)="auth.logout()">Log out</button>
        } @else {
          <a routerLink="/login">Log in</a>
          <a routerLink="/register">Register</a>
        }
      </nav>
    </header>
    <main class="container"><router-outlet /></main>
    <footer>CareFlow · Clinic appointment and queue management</footer>
  `
})
export class AppComponent {
  auth = inject(AuthService);
}
