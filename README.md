# EventHub — Event Management & Ticket Booking System

EventHub is a full-stack MERN (MongoDB, Express, React, Node.js) event discovery, ticket booking, and organizer management platform featuring atomic ticket inventory control, QR-code electronic tickets, role-based access control, GitHub OAuth sign-in, Nodemailer transactional emails, and an EventEmitter-driven Socket.IO real-time notification pipeline.

---

## Technology Stack

- **Frontend**: React 19, Vite, React Router, Axios, Lucide Icons, Socket.IO Client
- **Backend**: Node.js, Express 5 (MVC), Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, Node `EventEmitter`, Socket.IO, `qrcode`, Nodemailer
- **Database**: MongoDB Atlas

---

## Project Structure

```text
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # Navbar, TicketCard, DemoPaymentModal, GitHubLoginButton, NotificationBell, Route guards
│   │   ├── context/        # AuthContext (JWT + user session state)
│   │   ├── pages/          # Home, Events, EventDetails, MyBookings, OrganizerDashboard, CreateEvent, Attendees, VerifyTicket, Login, Signup
│   │   └── services/       # Axios API client & Socket.IO client
│   ├── API_INTEGRATION.md
│   └── vercel.json         # Split-deployment SPA rewrite config
├── server/                 # Express + Mongoose + Socket.IO backend
│   ├── config/             # Environment, CORS, and MongoDB Atlas connection
│   ├── controllers/        # authController, userController, eventController, bookingController
│   ├── data/               # sampleEvents.json (sample event reference dataset)
│   ├── events/             # eventBus.js (Node.js EventEmitter -> Socket.IO & email listeners)
│   ├── middleware/         # JWT auth, RBAC role checks, DB availability guard, JSON error handler
│   ├── models/             # User, Event, Booking Mongoose schemas
│   ├── routes/             # authRoutes, userRoutes, eventRoutes, bookingRoutes
│   ├── services/           # Optional Nodemailer SMTP/Gmail email helper
│   ├── sockets/            # Authenticated Socket.IO rooms & notifications
│   └── utils/              # QR code ticket generator
├── .env.example
├── render.yaml             # Render unified deployment blueprint
└── package.json            # Root workspace & production startup scripts
```

---

## Environment Variables

Configure these variables in Google AI Studio Secrets, your cloud host, or a local `.env` file (never commit secrets):

| Variable | Required | Description |
|---|---|---|
| `PORT` | Optional | Server port (defaults to `3000`) |
| `MONGO_URI` | Required | MongoDB Atlas connection string |
| `JWT_SECRET` | Recommended | Secret key for signing JWT tokens (falls back to an ephemeral in-memory secret if unset) |
| `ORGANIZER_INVITE_CODE` | Optional | Invite code required to register an `organizer` account via signup |
| `APP_URL` | Recommended | Public base URL of the deployed app (used for OAuth callbacks) |
| `CLIENT_URL` / `ALLOWED_ORIGINS` | Optional | Comma-separated allowed frontend origin(s) for CORS & Socket.IO |
| `GITHUB_CLIENT_ID` | Optional (for OAuth) | GitHub OAuth App Client ID |
| `GITHUB_CLIENT_SECRET` | Optional (for OAuth) | GitHub OAuth App Client Secret |
| `GITHUB_CALLBACK_URL` | Optional | Explicit GitHub callback override (defaults to `<origin>/api/auth/github/callback`) |
| `EMAIL_USER` | Optional (for Email) | Gmail/SMTP sender username |
| `EMAIL_PASS` | Optional (for Email) | Gmail app password or SMTP password |
| `EMAIL_HOST` / `EMAIL_PORT` / `EMAIL_SECURE` / `EMAIL_FROM` | Optional | Custom SMTP transport settings (defaults to Gmail service when `EMAIL_HOST` is omitted) |
| `VITE_API_URL` / `VITE_SOCKET_URL` | Optional (Split Deploy) | Frontend API & Socket.IO base URLs when hosting client separately from backend |

---

## GitHub OAuth Setup

1. Open **GitHub Developer Settings** (`https://github.com/settings/developers`) and create an **OAuth App**.
2. Set **Authorization callback URL** to `<YOUR_APP_ORIGIN>/api/auth/github/callback` (for example, your AI Studio Dev/Shared URL or deployed Render URL + `/api/auth/github/callback`).
3. Set `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in environment secrets.
4. Note: EventHub uses a popup-based OAuth flow (`GET /api/auth/github/url` -> direct `github.com` authorize popup -> `GET /api/auth/github/callback` -> `postMessage` + `POST /api/auth/github/exchange`) compatible with iframe previews.

---

## Email Notifications Setup

- `server/services/emailService.js` sends real welcome, booking confirmation, and booking cancellation emails via Nodemailer when `EMAIL_USER` and `EMAIL_PASS` are configured.
- When email credentials are absent, the server does **not** fake delivery (`emailConfigured: false` on `/api/health`, email calls return `{ sent: false, skipped: true }`).

---

## MongoDB Atlas & Sample Data

1. Create a cluster in **MongoDB Atlas**, configure a DB user + Network Access (`0.0.0.0/0` for cloud runtimes), and set `MONGO_URI`.
2. Sample event payloads are stored in `server/data/sampleEvents.json` (and can also be published from the Organizer Dashboard).

---

## Setup, Build & Deployment

### Local Development / Unified Production Host (Render, Railway, Cloud Run)
```bash
npm install
npm run build      # Builds client/dist
npm start          # Starts Express + Socket.IO on PORT (default 3000) serving API + SPA
npm run lint       # Runs ESLint on client
```
- **Render**: Use the included `render.yaml` blueprint (`buildCommand: npm install && npm run build`, `startCommand: npm start`, `healthCheckPath: /api/health`).
- **Split Deployment (Vercel Frontend + Render Backend)**: Deploy `/client` using `client/vercel.json` with `VITE_API_URL=https://<backend-url>/api` and `VITE_SOCKET_URL=https://<backend-url>`, and set `CLIENT_URL` on the backend to your Vercel domain.

---

## API Documentation

### Health
- `GET /api/health` — Reports `database`, `databaseName`, `emailConfigured`, `githubOAuthConfigured`, `paymentGateway`, `organizerInviteConfigured`, and `jwtSecretConfigured` (no secrets exposed).

### Authentication & Users
- `POST /api/auth/signup` — Register an attendee (`role: "user"`) or organizer (with valid `organizerCode`).
- `POST /api/auth/login` — Authenticate with email + password (`bcrypt`) and receive `{ token, user }`.
- `GET /api/auth/github/status` — Check whether GitHub OAuth credentials are configured.
- `GET /api/auth/github/url` — Generate GitHub authorization URL with signed CSRF `state`.
- `GET /api/auth/github/callback` — Exchange GitHub code, find/create user, and return single-use `exchangeCode` to opener window.
- `POST /api/auth/github/exchange` — Exchange one-time `exchangeCode` for `{ token, user }`.
- `GET /api/users/profile` *(Bearer JWT)* — Retrieve authenticated user profile.
- `PATCH /api/users/:id/role` *(Bearer JWT, `organizer`)* — Update user role (`user` | `organizer`).

### Events
- `GET /api/events` — List/filter/sort events (`q`/`search`, `category`, `date`, `dateFilter`, `startDate`, `endDate`, `minPrice`, `maxPrice`, `availableOnly`, `organizer`, `sort`).
- `GET /api/events/:id` — Get single event details.
- `GET /api/events/organizer/stats` *(Bearer JWT, `organizer`)* — Confirmed booking stats, attendees, and revenue breakdown (excludes pending reservations).
- `POST /api/events` *(Bearer JWT, `organizer`)* — Create event.
- `PUT /api/events/:id` *(Bearer JWT, `organizer` owner)* — Update owned event and emit `event:updated` notification.
- `DELETE /api/events/:id` *(Bearer JWT, `organizer` owner)* — Delete owned event and emit `event:deleted` notification.

### Bookings, Simulated Payments & QR Tickets
- `POST /api/bookings` *(Bearer JWT)* — Atomic free (`₹0`) event booking with immediate `ticketCode`, `qrCode`, and `booking:confirmed` event.
- `POST /api/bookings/create-payment-order` *(Bearer JWT)* — Server-calculated INR total + atomic seat reservation (`pending` demo payment session).
- `POST /api/bookings/confirm-payment` *(Bearer JWT, owner)* — Confirm demo payment (`demo_card` | `demo_upi`), generate `ticketCode` + `qrCode`, and emit `booking:confirmed`.
- `POST /api/bookings/mark-payment-failed` *(Bearer JWT, owner)* — Mark failed/cancelled checkout and release reserved tickets once.
- `GET /api/bookings/payment-status/:bookingId` *(Bearer JWT, owner)* — Check booking/payment state (QR withheld unless `confirmed`).
- `GET /api/bookings/my-bookings` *(Bearer JWT)* — User booking history (QR withheld for non-confirmed bookings).
- `PUT /api/bookings/cancel/:id` *(Bearer JWT, owner)* — Atomic cancellation, simulated refund for paid bookings, single inventory restoration, QR clearing, and `booking:cancelled` event.
- `GET /api/bookings/event/:eventId` *(Bearer JWT, `organizer` owner)* — Event attendee roster.
- `GET /api/bookings/:id/ticket` *(Bearer JWT, owner or event organizer)* — Confirmed QR ticket retrieval.
- `GET /api/bookings/verify/:ticketCode` / `POST /api/bookings/verify` *(Bearer JWT, `organizer` owner)* — Gate ticket verification (validates confirmed passes, rejects cancelled/unknown codes).

---

## Additional Meaningful Features (Beyond Core Theme)

1. **QR-Code Electronic Tickets & Gate Verification**: Generates verifiable Base64 PNG QR passes only after booking confirmation, withholds QR payloads on pending/failed/cancelled bookings, and provides an organizer-owned `/verify-ticket` scanner/checker.
2. **Simulated Demo Payment Gateway & Refund Lifecycle**: Server-authoritative INR pricing, atomic seat reservation with expiry cleanup, Demo Card / Demo UPI selection, failure simulation, and instant simulated refunds (`DEMO-PAY-*` / `DEMO-REF-*`) without external payment credentials.
3. **EventEmitter-Driven Real-Time Notifications**: `server/events/eventBus.js` emits domain events (`booking:confirmed`, `booking:cancelled`, `event:updated`, `event:deleted`) to JWT-authenticated Socket.IO rooms (`user:<id>`) and optional Nodemailer emails.

---

## Submission Checklist (Manual Steps)

- [ ] **Live Deployment Link**: *(Add your deployed Render / Cloud Run / Vercel URL after publishing)*
- [ ] **Screenshots**: *(Add screenshots of Home, Events, Demo Payment Checkout, My Bookings QR Ticket, Organizer Dashboard, and Verify Ticket before final PDF/portal submission)*
