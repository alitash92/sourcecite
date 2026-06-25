import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import type { JSX } from 'react';
import Landing from './pages/Landing';
import Home from './pages/Home';
import Auth from './pages/Auth';
import { getSession } from './lib/session';

/* Demo gate: redirect to /signin when there is no local session. */
function Gated({ children }: { children: JSX.Element }) {
  return getSession() ? children : <Navigate to="/signin" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public marketing landing */}
        <Route path="/" element={<Landing />} />
        {/* Gated product */}
        <Route path="/app" element={<Gated><Home /></Gated>} />
        <Route path="/signin" element={<Auth mode="signin" />} />
        <Route path="/signup" element={<Auth mode="signup" />} />
        {/* Legacy routes — redirect to the app */}
        <Route path="/dashboard" element={<Navigate to="/app" replace />} />
        <Route path="/ask" element={<Navigate to="/app" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
