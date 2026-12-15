import { Injectable, signal } from '@angular/core';
import * as signalR from '@microsoft/signalr';
import { Subject } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class QueueRealtimeService {
  private connection: signalR.HubConnection | null = null;
  private updatesSubject = new Subject<any>();
  updates$ = this.updatesSubject.asObservable();
  connected = signal(false);

  start() {
    if (this.connection) return;
    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(`${environment.apiUrl}/hubs/queue`)
      .withAutomaticReconnect()
      .build();

    this.connection.on('QueueUpdated', payload => this.updatesSubject.next(payload));
    this.connection.onreconnected(() => this.connected.set(true));
    this.connection.onclose(() => this.connected.set(false));

    this.connection.start()
      .then(() => this.connected.set(true))
      .catch(() => this.connected.set(false));
  }
}
