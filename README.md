# EventHub — Event Management & Ticket Booking System

EventHub is a full-stack MERN (MongoDB, Express, React, Node.js) event discovery, ticket booking, and organizer management platform featuring atomic ticket inventory control, QR-code electronic tickets, role-based access control, optional email notifications, and authenticated real-time updates via Socket.IO.

---

## Technology Stack

- **Frontend**: React 19, Vite, React Router, Axios, Lucide Icons, Socket.IO Client
- **Backend**: Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, Socket.IO, `qrcode`, Nodemailer
- **Database**: MongoDB Atlas

---

## Project Structure

```text
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── components/     # Navbar, TicketCard, NotificationBell, Route guards, etc.
│   │   ├── context/        # AuthContext (JWT + user session state)
│   │   ├── pages/          # Home, Events, EventDetails, MyBookings, OrganizerDashboard, Attendees, CreateEvent, Login, Signup
│   │   └── services/       # Axios API client & Socket.IO client
│   └── API_INTEGRATION.md
├── server/                 # Express + Mongoose + Socket.IO backend
│   ├── config/             # Environment, CORS, and MongoDB Atlas connection
│   ├── controllers/        # authController, userController, eventController, bookingController
│   ├── middleware/         # JWT auth, role checks, DB availability guard, JSON error handler
│   ├── models/             # User, Event, Booking Mongoose schemas
│   ├── routes/             # authRoutes, userRoutes, eventRoutes, bookingRoutes
│   ├── services/           # Optional Nodemailer email helper
│   ├── sockets/            # Authenticated Socket.IO rooms & notifications
│   └── utils/              # QR code ticket generator
├── .env.example
└── package.json            # Root workspace & production startup scripts
```

---

## Environment Variables

Configure these variables in Google AI Studio Secrets or a local `.env` file (never commit secrets):

| Variable | Required | Description |
|---|---|---|
| `PORT` | Optional | Server port (defaults to `3000`) |
| `MONGO_URI` | Required | MongoDB Atlas connection string |
| `JWT_SECRET` | Recommended | Secret key for signing JWT tokens (falls back to an ephemeral in-memory secret if unset) |
| `ORGANIZER_INVITE_CODE` | Optional | Invite code required to register an `organizer` account via signup |
| `CLIENT_URL` | Optional | Comma-separated allowed frontend origin(s) for CORS & Socket.IO |
| `EMAIL_USER` | Optional | Gmail/SMTP sender address for optional confirmation emails |
| `EMAIL_PASS` | Optional | Gmail app password for optional confirmation emails |

See `.env.example` for placeholder names.

---

## MongoDB Atlas Configuration

1. Create a cluster in **MongoDB Atlas**.
2. Under **Database Access**, create a database user with read/write permissions.
3. Under **Network Access**, allow access from your runtime/deployment IP addresses (`0.0.0.0/0` if dynamic cloud hosts connect to Atlas).
4. Copy the `mongodb+srv://...` connection string and store it in the `MONGO_URI` secret.
5. Note: If `MONGO_URI` is missing or Atlas is unreachable, `/api/health` reports `database: "disconnected"` and database-backed routes return `503 Service Unavailable` rather than mock data.

---

## Setup & Running Locally

```bash
# Install workspace dependencies
npm install

# Build the frontend and start the unified Express + Socket.IO server on port 3000
npm run dev

# Or run build and start separately
npm run build
npm start

# Run frontend lint checks
npm run lint
```

---

## API Documentation

### Health
- `GET /api/health` — Reports server status, MongoDB connection status, and whether email is configured.

### Authentication & Users
- `POST /api/auth/signup` — Register a new user (`name`, `email`, `password`). Defaults to `role: "user"`. Requests specifying `role: "organizer"` require a matching `organizerCode` (`ORGANIZER_INVITE_CODE`).
- `POST /api/auth/login` — Authenticate and receive `{ token, user }`.
- `GET /api/users/profile` *(Bearer JWT)* — Retrieve the authenticated user's profile (password excluded).
- `PATCH /api/users/:id/role` *(Bearer JWT, `organizer`)* — Update a user's role (`user` or `organizer`).

### Events
- `GET /api/events` — List events with optional query params: `q`/`search`, `category`, `date`, `dateFilter` (`upcoming` | `month`), `startDate`, `endDate`, `minPrice`, `maxPrice`, `availableOnly`, `organizer`, `sort`.
- `GET /api/events/:id` — Get full details for a single event.
- `GET /api/events/organizer/stats` *(Bearer JWT, `organizer`)* — Aggregate total events, bookings, attendees, availability, revenue, and per-event breakdown.
- `POST /api/events` *(Bearer JWT, `organizer`)* — Create a new event (`title`, `description`, `category`, `date`, `time`, `venue`, `price`, `totalTickets`, optional `image`).
- `PUT /api/events/:id` *(Bearer JWT, `organizer` owner)* — Update an owned event while preserving sold ticket inventory consistency; notifies confirmed attendees via Socket.IO.
- `DELETE /api/events/:id` *(Bearer JWT, `organizer` owner)* — Delete an owned event and notify confirmed attendees.

### Bookings & QR Tickets
- `POST /api/bookings` *(Bearer JWT)* — Atomically reserve `tickets` for `eventId`, decrement `availableTickets`, generate a unique `ticketCode` and PNG Data URL `qrCode`, and send private Socket.IO & optional email notifications.
- `GET /api/bookings/my-bookings` or `GET /api/bookings/my` *(Bearer JWT)* — Retrieve the authenticated user's booking history with `qrCode`.
- `PUT /api/bookings/cancel/:id` or `PATCH /api/bookings/:id/cancel` *(Bearer JWT, booking owner)* — Atomically cancel a confirmed booking, restore `availableTickets`, and notify attendee and organizer.
- `GET /api/bookings/event/:eventId` *(Bearer JWT, `organizer` owner)* — Retrieve attendee bookings populated with user name/email and ticket code.
- `GET /api/bookings/:id/ticket` *(Bearer JWT, booking owner or event organizer)* — Retrieve ticket and QR code details.
- `GET /api/bookings/verify/:ticketCode` or `POST /api/bookings/verify` *(Bearer JWT, `organizer` owner)* — Verify a ticket code's validity and check-in status.

---

## Implemented Additional Features

1. **QR-Code Electronic Tickets**: Generates and persists Base64 PNG QR codes (`qrcode`) containing verifiable `{ ticketCode, bookingId, eventId }` payloads.
2. **Real-Time Socket.IO Notifications**: JWT-authenticated Socket.IO connections with isolated `user:<id>` rooms for booking confirmations, organizer sales alerts, cancellations, and event updates.
3. **Optional Transactional Emails**: Non-blocking Nodemailer integration that sends welcome, booking confirmation, and cancellation emails when `EMAIL_USER` and `EMAIL_PASS` are configured without blocking startup or API calls if omitted.
