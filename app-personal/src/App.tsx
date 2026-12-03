import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { PublicOnly, RequireAccess } from './components/Guards';
import { AuthProvider } from './context/AuthProvider';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { StudentsPage } from './pages/StudentsPage';
import { UnauthorizedPage } from './pages/UnauthorizedPage';
import { WorkoutEditorPage } from './pages/WorkoutEditorPage';
import { WorkoutsPage } from './pages/WorkoutsPage';
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cadastro" element={<RegisterPage />} />
            <Route path="/recuperar-senha" element={<ForgotPasswordPage />} />
            <Route path="/nao-autorizado" element={<UnauthorizedPage />} />
          </Route>
          <Route element={<RequireAccess />}>
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="alunos" element={<StudentsPage />} />
              <Route path="treinos" element={<WorkoutsPage />} />
              <Route path="treinos/nova" element={<WorkoutEditorPage />} />
              <Route path="treinos/:id" element={<WorkoutEditorPage />} />
              <Route path="perfil" element={<ProfilePage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
