import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext.jsx';
import { LoginPage } from './pages/Login/LoginPage.jsx';
import { RegisterPage } from './pages/Registration/RegisterPage.jsx';
import { HomePage } from './pages/Home/HomePage.jsx';
import { HistoryPage } from './pages/History/HistoryPage.jsx';
import { ProfilePage } from './pages/Profile/ProfilePage.jsx';
import { SettingsPage } from './pages/Settings/SettingsPage.jsx';
import { PrescriptionModule } from './modules/prescription/PrescriptionModule.jsx';
import { EmergencyModule } from './modules/emergency/EmergencyModule.jsx';
import { SimulationAdapter } from './adapters/SimulationAdapter.jsx';
import { CompanionAdapter } from './adapters/CompanionAdapter.jsx';
import { ReminderOverlay } from './modules/reminders/ReminderOverlay.jsx';

function ProtectedRoute({ children, requiredRole }) {
  const { isAuthenticated, role } = useApp();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requiredRole && role !== requiredRole) {
    return <Navigate to="/home" replace />;
  }

  return children;
}

function DefaultRedirect() {
  const { isAuthenticated } = useApp();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to="/home" replace />;
}

function AppRoutes() {
  const { role } = useApp();

  return (
    <>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* Patient Zero-Text Routes */}
        <Route
          path="/home"
          element={
            <ProtectedRoute requiredRole="patient">
              <HomePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/prescription"
          element={
            <ProtectedRoute>
              <PrescriptionModule />
            </ProtectedRoute>
          }
        />
        <Route
          path="/simulation"
          element={
            <ProtectedRoute requiredRole="patient">
              <SimulationAdapter />
            </ProtectedRoute>
          }
        />
        <Route
          path="/companion"
          element={
            <ProtectedRoute requiredRole="patient">
              <CompanionAdapter />
            </ProtectedRoute>
          }
        />
        <Route
          path="/emergency"
          element={
            <ProtectedRoute requiredRole="patient">
              <EmergencyModule />
            </ProtectedRoute>
          }
        />
        <Route
          path="/history"
          element={
            <ProtectedRoute requiredRole="patient">
              <HistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute requiredRole="patient">
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/settings"
          element={
            <ProtectedRoute requiredRole="patient">
              <SettingsPage />
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<DefaultRedirect />} />
      </Routes>

      {/* Global Automatic Medication Reminder Overlay for Patients */}
      {role === 'patient' && <ReminderOverlay />}
    </>
  );
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
