import { Routes } from '@angular/router';
import { LoginComponent } from './pages/login.component';
import { RegisterComponent } from './pages/register.component';
import { DoctorsComponent } from './pages/doctors.component';
import { AppointmentsComponent } from './pages/appointments.component';
import { QueueComponent } from './pages/queue.component';
import { AdminComponent } from './pages/admin.component';

export const routes: Routes = [
  { path: '', component: DoctorsComponent },
  { path: 'login', component: LoginComponent },
  { path: 'register', component: RegisterComponent },
  { path: 'appointments', component: AppointmentsComponent },
  { path: 'queue', component: QueueComponent },
  { path: 'admin', component: AdminComponent },
  { path: '**', redirectTo: '' }
];
