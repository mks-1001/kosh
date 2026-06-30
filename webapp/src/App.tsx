import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Dashboard } from './components/Dashboard';
import { Settings } from './components/Settings';
import './index.css';

const DEFAULT_PLATFORMS = [
  { domain: 'youtube.com', label: 'YouTube', color: '#ff0000' },
  { domain: 'twitter.com', label: 'Twitter', color: '#1da1f2' },
  { domain: 'medium.com', label: 'Medium', color: '#000000' },
  { domain: 'linkedin.com', label: 'LinkedIn', color: '#0a66c2' },
  { domain: 'instagram.com', label: 'Instagram', color: '#e1306c' }
];

export const MainApp = () => {
  const [data, setData] = useState<any[]>([]);
  const [customPlatforms, setCustomPlatforms] = useState<any[]>(DEFAULT_PLATFORMS);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState(document.body.getAttribute('data-theme') || 'dark');
  const [user, setUser] = useState<any>(null);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    document.body.setAttribute('data-theme', newTheme);
  };

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const userInfoBase64 = urlParams.get('user_info');
    if (userInfoBase64) {
      try {
        const userInfoStr = atob(userInfoBase64);
        const userObj = JSON.parse(userInfoStr);
        localStorage.setItem('kosh_user', JSON.stringify(userObj));
        setUser(userObj);
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch (e) {
        console.error("Failed to parse user info", e);
      }
    } else {
      const storedUser = localStorage.getItem('kosh_user');
      if (storedUser) setUser(JSON.parse(storedUser));
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    
    const fetchLinks = async () => {
      try {
        const res = await fetch('http://localhost:8000/links', { credentials: 'include' });
        if (res.ok) {
          const links = await res.json();
          const formatted = links.map((l: any) => ({
            id: l.id,
            url: l.url,
            title: l.title,
            source: l.platform,
            status: l.status,
            created_at: l.created_at,
            ...l.data
          }));
          setData(formatted);
          setCustomPlatforms(DEFAULT_PLATFORMS);
        }
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    
    fetchLinks();
    const interval = setInterval(fetchLinks, 5000); 
    
    return () => clearInterval(interval);
  }, [user]);

  if (!user) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', flexDirection: 'column', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}>
        <h2 style={{ marginBottom: '24px' }}>Welcome to Kosh Vault</h2>
        <button 
          onClick={() => window.location.href = 'http://localhost:8000/auth/login'}
          style={{ padding: '12px 24px', background: '#8b5cf6', color: 'white', borderRadius: '8px', border: 'none', cursor: 'pointer', fontSize: '16px', fontWeight: 'bold' }}
        >
          Login with Google
        </button>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/" element={<Dashboard data={data} loading={loading} customPlatforms={customPlatforms} theme={theme} toggleTheme={toggleTheme} />} />
        <Route path="/settings" element={<Settings data={data} customPlatforms={customPlatforms} setCustomPlatforms={setCustomPlatforms} user={user} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

export default function App() {
  return <MainApp />;
}
