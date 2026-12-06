# EventHub Frontend & Backend API Integration Reference

## 1. Integrated Backend Endpoints

| Feature | Method & Path | Auth / Role | Used In |
|---|---|---|---|
| Health check | `GET /api/health` | Public | Server diagnostics |
| Register user | `POST /api/auth/signup` | Public (`organizer` requires `organizerCode`) | `Signup.jsx` |
| Login | `POST /api/auth/login` | Public | `Login.jsx`, `Signup.jsx` |
| GitHub OAuth status | `GET /api/auth/github/status` | Public | Diagnostics |
| GitHub OAuth URL | `GET /api/auth/github/url` | Public | `GitHubLoginButton.jsx` |
| GitHub OAuth callback | `GET /api/auth/github/callback` | Public (signed CSRF `state`) | OAuth popup |
| GitHub OAuth exchange | `POST /api/auth/github/exchange` | Public (one-time `exchangeCode`) | `GitHubLoginButton.jsx`, `Login.jsx` |
| User profile | `GET /api/users/profile` | Bearer JWT | `services/api.js` |
| Update user role | `PATCH /api/users/:id/role` | Bearer JWT + `organizer` | Admin / Organizer API |
| List & filter events | `GET /api/events` | Public (`q`, `category`, `date`, `dateFilter`, `minPrice`, `maxPrice`, `availableOnly`, `sort`) | `Home.jsx`, `Events.jsx`, `OrganizerDashboard.jsx`, `Attendees.jsx` |
| Organizer event stats | `GET /api/events/organizer/stats` | Bearer JWT + `organizer` | `OrganizerDashboard.jsx` |
| Get event details | `GET /api/events/:id` | Public | `EventDetails.jsx`, `CreateEvent.jsx` |
| Create event | `POST /api/events` | Bearer JWT + `organizer` | `CreateEvent.jsx` |
| Update event | `PUT /api/events/:id` | Bearer JWT + `organizer` (owner) | `CreateEvent.jsx` |
| Delete event | `DELETE /api/events/:id` | Bearer JWT + `organizer` (owner) | `OrganizerDashboard.jsx` |
| Create free booking | `POST /api/bookings` | Bearer JWT (free `₹0` events only) | `EventDetails.jsx` |
| Create demo payment session | `POST /api/bookings/create-payment-order` | Bearer JWT (paid events) | `EventDetails.jsx` |
| Confirm demo payment | `POST /api/bookings/confirm-payment` | Bearer JWT (booking owner) | `EventDetails.jsx` |
| Mark failed/cancelled checkout | `POST /api/bookings/mark-payment-failed` (`POST /api/bookings/fail-payment`) | Bearer JWT (booking owner) | `EventDetails.jsx` |
| Get payment status | `GET /api/bookings/payment-status/:bookingId` | Bearer JWT (booking owner) | `services/api.js` |
| Get user bookings | `GET /api/bookings/my-bookings` (`GET /api/bookings/my`) | Bearer JWT | `MyBookings.jsx` |
| Cancel booking & simulated refund | `PUT /api/bookings/cancel/:id` (`PATCH /api/bookings/:id/cancel`) | Bearer JWT (owner) | `MyBookings.jsx` |
| Organizer event attendees | `GET /api/bookings/event/:eventId` | Bearer JWT + `organizer` (owner) | `Attendees.jsx` |
| Get QR ticket | `GET /api/bookings/:id/ticket` | Bearer JWT (owner or event organizer) | `services/api.js` |
| Verify QR ticket | `GET /api/bookings/verify/:ticketCode` / `POST /api/bookings/verify` | Bearer JWT + `organizer` (owner) | `VerifyTicket.jsx` |

## 2. EventEmitter & Real-Time Socket.IO Flow

- **EventEmitter Bus (`server/events/eventBus.js`)**: Controllers emit `booking:confirmed`, `booking:cancelled`, `event:updated`, and `event:deleted` domain events onto `eventBus`.
- **Socket.IO Authentication**: Clients pass JWT in `socket.auth.token` (`client/src/services/socket.js`).
- **Private Rooms**: Authenticated sockets join `user:<userId>` (and `organizer:<userId>` for organizers).
- **Emitted Socket.IO Events**:
  - `bookingConfirmed` → attendee room on ticket booking
  - `newBooking` → event organizer room on ticket booking
  - `notification` → attendee & organizer rooms on booking cancellation
  - `eventUpdated` → confirmed ticket holders' rooms when an event is updated or deleted
