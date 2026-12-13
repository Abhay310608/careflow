# CareFlow — Clinic Appointment & Queue Management

A deployable starter MVP for an individual .NET + Angular capstone.

## Included
- ASP.NET Core Web API, EF Core, Azure SQL-compatible database provider
- JWT authentication and patient registration
- Doctor directory and doctor schedule management
- Appointment booking/cancellation with database transaction + unique active-slot constraint
- Daily queue token generation
- Angular standalone frontend with login, registration, doctors, appointments and queue views
- Basic xUnit test project
- Local development and Azure deployment notes

## Requirements
- .NET 10 SDK (the .NET 11 SDK can also build a net10.0 project if the .NET 10 targeting pack is available)
- Node.js 24 LTS and Angular CLI 21
- Azure SQL Database or SQL Server
- Git

## 1. Configure the API

From this folder:

```bash
cd backend/CareFlow.API
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=tcp:YOURSERVER.database.windows.net,1433;Initial Catalog=CareFlowDB;Persist Security Info=False;User ID=YOURUSER;Password=YOURPASSWORD;Encrypt=True;TrustServerCertificate=False;Connection Timeout=30;"
dotnet user-secrets set "Jwt:Key" "REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS_LONG"
dotnet user-secrets set "Jwt:Issuer" "CareFlow"
dotnet user-secrets set "Jwt:Audience" "CareFlowClient"
```

For a local SQL Server connection, use a local SQL Server connection string instead.
Never commit real passwords or JWT keys.

## 2. Create the database

```bash
cd backend
dotnet tool install --global dotnet-ef
dotnet tool update --global dotnet-ef
dotnet ef migrations add InitialCreate --project CareFlow.Infrastructure --startup-project CareFlow.API --output-dir Data/Migrations
dotnet ef database update --project CareFlow.Infrastructure --startup-project CareFlow.API
```

The API seeds demo doctors on startup. The first user can register as a patient.
For demo administration, set `BootstrapAdmin:Email` and `BootstrapAdmin:Password` as user-secrets before starting the API. The bootstrap account is created with the Admin role if it does not exist.

```bash
cd CareFlow.API
dotnet run
```

The API listens on the URL printed in the terminal. Open `/openapi/v1.json` to inspect its OpenAPI document.

## 3. Run Angular

In a second terminal:

```bash
cd frontend/careflow-ui
npm install
npm start
```

Open http://localhost:4200.

The frontend expects the API at `http://localhost:5000` by default. If your API uses a different URL, edit `src/environments/environment.ts`.
For local HTTPS, set `apiUrl` to the HTTPS URL shown by `dotnet run`.

## 4. Demo flow
1. Register a patient account.
2. Log in.
3. Browse doctors.
4. Book a date/time slot.
5. View your appointments and queue token.
6. Cancel an appointment if needed.

Admin bootstrap can create doctors and schedules through the protected admin endpoints. The seeded demo doctors are visible immediately.

## 5. API endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/doctors` | Public |
| GET | `/api/doctors/{id}` | Public |
| POST | `/api/doctors` | Admin |
| POST | `/api/doctors/{id}/slots` | Admin |
| GET | `/api/appointments/mine` | Patient |
| POST | `/api/appointments` | Patient |
| POST | `/api/appointments/{id}/cancel` | Patient/Admin |
| GET | `/api/queue/today` | Patient/Doctor/Admin |
| GET | `/api/admin/appointments` | Admin |

## 6. Important engineering notes
- Appointment booking is protected by a unique filtered index on `(DoctorId, SlotStartUtc)` for active appointments and a serializable transaction. This is the critical double-booking guard; application-side checks alone are not sufficient.
- All appointment timestamps are stored as UTC. The UI sends ISO timestamps. Decide and document the clinic's display timezone before production.
- This is an educational MVP, not a medical records system. Do not store diagnoses, prescriptions, or real patient clinical data.
- Before production: add email verification, password reset, refresh-token rotation, rate limiting, audit logging, structured validation, monitoring, backups, privacy review, and stronger operational controls.
- Add integration tests against a disposable SQL Server/Azure SQL database before relying on concurrency behavior in production.

## 7. Deployment outline

### API — Azure App Service
1. Create an Azure App Service for .NET 10 (Linux or Windows).
2. Publish:
   ```bash
   cd backend/CareFlow.API
   dotnet publish -c Release -o ./publish
   ```
3. Deploy the contents of `publish` using the App Service deployment method you choose.
4. In App Service → Configuration → Application settings, set:
   - `ConnectionStrings__DefaultConnection`
   - `Jwt__Key`
   - `Jwt__Issuer`
   - `Jwt__Audience`
   - `BootstrapAdmin__Email` and `BootstrapAdmin__Password` only if bootstrapping an admin
5. Configure Azure SQL firewall/network access for the App Service.
6. Set `ASPNETCORE_ENVIRONMENT=Production`.
7. Set the production Angular origin in the API CORS configuration before deploying.

### Frontend — Azure Static Web Apps
1. Build:
   ```bash
   cd frontend/careflow-ui
   npm ci
   npm run build
   ```
2. Deploy the Angular browser output directory under `dist/careflow-ui/browser` (verify the exact output path after build).
3. Set the production API URL in `src/environments/environment.ts` before building, or replace it with Angular file replacements/environment configuration.
4. Add the deployed frontend origin to the API CORS allow-list.

Do not deploy until you have replaced all demo secrets and tested the production configuration.
