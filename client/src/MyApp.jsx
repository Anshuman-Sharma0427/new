import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import OrganizerRoute from './components/OrganizerRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Events from './pages/Events';
import EventDetails from './pages/EventDetails';
import MyBookings from './pages/MyBookings';
import OrganizerDashboard from './pages/OrganizerDashboard';
import CreateEvent from './pages/CreateEvent';
import Attendees from './pages/Attendees';
import VerifyTicket from './pages/VerifyTicket';

function MyApp() {
    return (
        <BrowserRouter>
            <div className="eh-app-shell">
                <Navbar />

                <main className="eh-main">
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/login" element={<Login />} />
                        <Route path="/signup" element={<Signup />} />
                        <Route path="/events" element={<Events />} />
                        <Route path="/events/:id" element={<EventDetails />} />

                        <Route
                            path="/my-bookings"
                            element={
                                <ProtectedRoute>
                                    <MyBookings />
                                </ProtectedRoute>
                            }
                        />

                        <Route
                            path="/organizer-dashboard"
                            element={
                                <OrganizerRoute>
                                    <OrganizerDashboard />
                                </OrganizerRoute>
                            }
                        />
                        <Route
                            path="/create-event"
                            element={
                                <OrganizerRoute>
                                    <CreateEvent />
                                </OrganizerRoute>
                            }
                        />
                        <Route
                            path="/edit-event/:id"
                            element={
                                <OrganizerRoute>
                                    <CreateEvent />
                                </OrganizerRoute>
                            }
                        />
                        <Route
                            path="/attendees"
                            element={
                                <OrganizerRoute>
                                    <Attendees />
                                </OrganizerRoute>
                            }
                        />
                        <Route
                            path="/organizer-dashboard/attendees/:eventId"
                            element={
                                <OrganizerRoute>
                                    <Attendees />
                                </OrganizerRoute>
                            }
                        />
                        <Route
                            path="/verify-ticket"
                            element={
                                <OrganizerRoute>
                                    <VerifyTicket />
                                </OrganizerRoute>
                            }
                        />

                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </main>

                <Footer />
            </div>
        </BrowserRouter>
    );
}

export default MyApp;