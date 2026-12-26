import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import api from './services/api';
import LandingPage from './pages/LandingPage';
import { AuthUser, LoginPage, RegisterPage } from './pages/AuthPages';
import PortalWorkspace from './pages/PortalWorkspace';

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('coe_theme') !== 'light');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(() => Boolean(localStorage.getItem('coe_token')));

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('coe_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    const t = localStorage.getItem('coe_token');
    if (!t) {
      setChecking(false);
      return;
    }
    api
      .get('/auth/me')
      .then((r) => setUser(r.data))
      .catch(() => {
        localStorage.removeItem('coe_token');
        setUser(null);
      })
      .finally(() => setChecking(false));
  }, []);

  const logout = () => {
    localStorage.removeItem('coe_token');
    setUser(null);
  };

  if (checking) {
    return (
      <div className="boot-screen">
        <div className="mono-eyebrow">NVIDIA COE × ADITYA UNIVERSITY</div>
        <p className="muted">Initializing workspace...</p>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <LandingPage
              user={user}
              dark={dark}
              setDark={setDark}
              onLogout={logout}
            />
          }
        />
        <Route
          path="/login"
          element={user ? <Navigate to="/portal" replace /> : <LoginPage onAuth={setUser} />}
        />
        <Route
          path="/register"
          element={user ? <Navigate to="/portal" replace /> : <RegisterPage onAuth={setUser} />}
        />
        <Route
          path="/portal"
          element={
            user ? (
              <PortalWorkspace
                user={user}
                setUser={setUser}
                dark={dark}
                setDark={setDark}
                onLogout={logout}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
