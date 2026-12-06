# EventHub Frontend & Backend API Integration Reference

## 1. Integrated Backend Endpoints

| Feature | Method & Path | Auth / Role | Used In |
|---|---|---|---|
| Health check | `GET /api/health` | Public | Server diagnostics |
| Register user | `POST /api/auth/signup` | Public (`organizer` requires `organizerCode`) | `Signup.jsx` |
| Login | `POST /api/auth/login` | Public | `Login.jsx`, `Signup.jsx` |
| User profile | `GET /api/users/profile` | Bearer JWT | `services/api.js` |
| Update user role | `PATCH /api/users/:id/role` | Bearer JWT + `organizer` | Admin / Organizer API |
| List & filter events | `GET /api/events` | Public (`q`, `category`, `date`, `dateFilter`, `minPrice`, `maxPrice`, `availableOnly`, `sort`) | `Home.jsx`, `Events.jsx`, `OrganizerDashboard.jsx`, `Attendees.jsx` |
| Organizer event stats | `GET /api/events/organizer/stats` | Bearer JWT + `organizer` | `OrganizerDashboard.jsx` |
| Get event details | `GET /api/events/:id` | Public | `EventDetails.jsx`, `CreateEvent.jsx` |
| Create event | `POST /api/events` | Bearer JWT + `organizer` | `CreateEvent.jsx` |
| Update event | `PUT /api/events/:id` | Bearer JWT + `organizer` (owner) | `CreateEvent.jsx` |
| Delete event | `DELETE /api/events/:id` | Bearer JWT + `organizer` (owner) | `OrganizerDashboard.jsx` |
| Create free booking | `POST /api/bookings` | Bearer JWT (free `₹0` events only) | `EventDetails.jsx` |
| Create Razorpay order | `POST /api/bookings/create-payment-order` | Bearer JWT (paid events) | `EventDetails.jsx` |
| Verify Razorpay payment | `POST /api/bookings/verify-payment` | Bearer JWT (booking owner) | `EventDetails.jsx` |
| Mark failed checkout | `POST /api/bookings/mark-payment-failed` | Bearer JWT (booking owner) | `EventDetails.jsx` |
| Get payment status | `GET /api/bookings/payment-status/:bookingId` | Bearer JWT (booking owner) | `services/api.js` |
| Razorpay webhook | `POST /api/bookings/webhook/razorpay` | `X-Razorpay-Signature` HMAC SHA256 | Razorpay Server |
| Get user bookings | `GET /api/bookings/my-bookings` (`GET /api/bookings/my`) | Bearer JWT | `MyBookings.jsx` |
| Cancel booking & refund | `PUT /api/bookings/cancel/:id` (`PATCH /api/bookings/:id/cancel`) | Bearer JWT (owner) | `MyBookings.jsx` |
| Organizer event attendees | `GET /api/bookings/event/:eventId` | Bearer JWT + `organizer` (owner) | `Attendees.jsx` |
| Get QR ticket | `GET /api/bookings/:id/ticket` | Bearer JWT (owner or event organizer) | `services/api.js` |
| Verify QR ticket | `GET /api/bookings/verify/:ticketCode` / `POST /api/bookings/verify` | Bearer JWT + `organizer` (owner) | `VerifyTicket.jsx` |

## 2. Real-Time Socket.IO Events

- **Authentication**: Clients pass JWT in `socket.auth.token` (`client/src/services/socket.js`).
- **Private Rooms**: Authenticated sockets join `user:<userId>` (and `organizer:<userId>` for organizers).
- **Emitted Events**:
  - `bookingConfirmed` → attendee room on ticket booking
  - `newBooking` → event organizer room on ticket booking
  - `notification` → attendee & organizer rooms on booking cancellation
  - `eventUpdated` → confirmed ticket holders' rooms when an event is updated or deleted
