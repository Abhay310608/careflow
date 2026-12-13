import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthResponse } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly key = 'careflow.auth';
  currentUser = signal<AuthResponse | null>(this.read());

  constructor(private http: HttpClient) {}

  private read(): AuthResponse | null {
    const raw = localStorage.getItem(this.key);
    return raw ? JSON.parse(raw) as AuthResponse : null;
  }

  login(email: string, password: string) {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/api/auth/login`, { email, password })
      .pipe(tap(user => this.save(user)));
  }

  register(fullName: string, email: string, password: string) {
    return this.http.post<AuthResponse>(`${environment.apiUrl}/api/auth/register`, { fullName, email, password })
      .pipe(tap(user => this.save(user)));
  }

  private save(user: AuthResponse) {
    localStorage.setItem(this.key, JSON.stringify(user));
    this.currentUser.set(user);
  }

  logout() {
    localStorage.removeItem(this.key);
    this.currentUser.set(null);
  }

  get token(): string | null { return this.currentUser()?.token ?? null; }
  get isLoggedIn(): boolean { return !!this.token; }
}
