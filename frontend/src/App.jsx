// tracks who is logged in and shows the right page. Logged out = the login page. Logged in = navbar, Watchlist, Search or Profile.
import { useState } from 'react';
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import NavBar from './components/NavBar';
import AuthPage from './pages/AuthPage';
import WatchlistPage from './pages/WatchlistPage';
import SearchPage from './pages/SearchPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  // sessionStorage keeps the login while the browser is open
  const [user, setUser] = useState(JSON.parse(sessionStorage.getItem('user') || 'null'));
  const navigate = useNavigate();

  function handleLogin(newUser, token) {
    sessionStorage.setItem('token', token);
    sessionStorage.setItem('user', JSON.stringify(newUser));
    setUser(newUser);
    navigate('/'); //start watchlist after logging in.
  }

  function handleLogout() {
    sessionStorage.clear();
    setUser(null);
    navigate('/');
  }

  function handleUserUpdate(updatedUser) {
    sessionStorage.setItem('user', JSON.stringify(updatedUser));
    setUser(updatedUser);
  }

  if (!user) {
    return <AuthPage onLogin={handleLogin} />;
  }

  return (
    <>
      <NavBar user={user} onLogout={handleLogout} />
      <main className="container py-4">
        <Routes>
          <Route path="/" element={<WatchlistPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route
            path="/profile"
            element={<ProfilePage user={user} onUpdate={handleUserUpdate} onDeleted={handleLogout} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </>
  );
}
