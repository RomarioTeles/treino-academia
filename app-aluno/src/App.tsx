import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { PublicOnly, RequireAccess } from './components/Guards';
import { AuthProvider } from './context/AuthProvider';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { InvitePage } from './pages/InvitePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { SessionPage } from './pages/SessionPage';
import { WorkoutViewPage } from './pages/WorkoutViewPage';
import { WorkoutsPage } from './pages/WorkoutsPage';
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/convite" element={<InvitePage />} />
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
          </Route>
          <Route element={<RequireAccess />}>
            <Route element={<AppLayout />}>
              <Route index element={<WorkoutsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="treinos" element={<WorkoutsPage />} />
              <Route path="treinos/:id" element={<WorkoutViewPage />} />
              <Route path="sessao/:id" element={<SessionPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
