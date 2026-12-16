# Scantinel: Graduation Project, First Semester

The full React dashboard, plus the parts of the backend finished this semester: accounts and the
database. The scanning engine (OWASP ZAP) is not part of this version.

## Repository layout

```
.
├── back/   # ASP.NET Core API (.NET 10): accounts + SQL Server database
└── front/  # React + TypeScript dashboard (Vite + Tailwind)
```

## What is real and what is example data

| Part | Source |
|---|---|
| Register, confirm email, login, logout, forgot / reset / change password | Real API and database |
| Database schema: users, tokens, websites, scans, findings | Real, created by EF Core migrations |
| Scans, findings, websites and categories shown in the dashboard | Example data in `front/src/demo` |

The example data is answered inside the browser and kept in `localStorage`, so changing a finding's
status, deleting or cancelling a scan and adding a website work and survive a reload, but they do
not change the database. Starting a scan, rescanning and verifying a website show a "not available
in this version yet" message instead of a made-up result.

The same example scans are also seeded in the database (`Persistence/DemoScans.cs`). Keep that file
and `front/src/demo/demoData.ts` in step.

When the scan endpoints exist, remove the `installDemoApi` call in `front/src/main.tsx` and the
dashboard will call them.

## Run

Needs the .NET 10 SDK, Node.js and the local `SQLEXPRESS` instance. From this folder:

```powershell
.\start.ps1     # API on 5081, dashboard on 5174
.\stop.ps1
```

On a new computer run `npm ci` in `front` once first. Logs are in `.runtime/logs/`.

The first start creates the `GradProjectFirstSemester` database. Ports and database differ from the
full project, so neither touches the other.

## Accounts

Only two accounts exist on a new database:

| Email | Password | Data |
|---|---|---|
| `alice@gradproject.local` | `Demo@12345` | 5 scans: 3 completed (one is a rescan to compare), 1 failed, 1 pending |
| `bob@gradproject.local` | `Demo@12345` | 1 completed scan |

Any other account is created from the Register page and starts empty. Registration and password
reset links are only sent by email, so SMTP must be set in user-secrets:

```powershell
cd back/src/ScannerApi
dotnet user-secrets set "Smtp:Host" "smtp.gmail.com"
dotnet user-secrets set "Smtp:Port" "587"
dotnet user-secrets set "Smtp:User" "you@gmail.com"
dotnet user-secrets set "Smtp:From" "you@gmail.com"
dotnet user-secrets set "Smtp:Password" "<16-character app password>"
```

Without SMTP, registration fails with 503 and no account is created. Alice and Bob cannot receive
a reset link because their addresses are not real; use a registered account to try password reset.

## API

Docs: `http://localhost:5081/scalar/v1`

| Endpoint | Purpose |
|---|---|
| `POST /api/auth/register` | Create an account and email the confirmation link |
| `POST /api/auth/confirm-email` | Activate the account |
| `POST /api/auth/resend-confirmation` | Send a new confirmation link |
| `POST /api/auth/login` | Access token + refresh token |
| `POST /api/auth/refresh` | Rotate the refresh token |
| `POST /api/auth/logout` | Revoke the refresh token |
| `POST /api/auth/forgot-password` | Email a reset link |
| `POST /api/auth/reset-password` | Set a new password |
| `GET /api/me` | Current account |
| `POST /api/me/change-password` | Change password |
