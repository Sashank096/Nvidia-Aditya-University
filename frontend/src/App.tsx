import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import { AuthUser, LoginPage, RegisterPage } from './pages/AuthPages';
import PortalWorkspace from './pages/PortalWorkspace';
import TrackPage from './pages/TrackPage';
import { initAmplifyIfPresent } from './services/amplifyClient';
import { getCurrentSessionUser, logoutSession } from './services/coeService';

export default function App() {
  const [dark, setDark] = useState(() => localStorage.getItem('coe_theme') !== 'light');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    localStorage.setItem('coe_theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await initAmplifyIfPresent();
      const sessionUser = await getCurrentSessionUser();
      if (mounted) {
        setUser(sessionUser);
        setChecking(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const logout = async () => {
    await logoutSession();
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
        <Route path="/track" element={<TrackPage />} />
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

