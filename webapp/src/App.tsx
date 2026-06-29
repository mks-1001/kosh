import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Settings as SettingsIcon } from 'lucide-react';
import { AuthProvider } from './components/Auth';
import { Dashboard } from './components/Dashboard';
import { Settings } from './components/Settings';
import { pullFromDrive } from './lib/drive';
import './index.css';

const DEFAULT_PLATFORMS = [
  { domain: 'youtube.com', label: 'YouTube', color: '#ef4444' },
  { domain: 'twitter.com', label: 'Twitter', color: '#0284c7' },
  { domain: 'medium.com', label: 'Medium', color: '#10b981' },
  { domain: 'linkedin.com', label: 'LinkedIn', color: '#0284c7' },
  { domain: 'instagram.com', label: 'Instagram', color: '#db2777' },
];

const Sidebar = ({ customPlatforms, theme, toggleTheme }: any) => {
  const location = useLocation();

  const uniqueLabels = [];
  const labelSet = new Set();
  (customPlatforms || []).forEach((cp: any) => {
    const l = cp.label.toLowerCase();
    if (!labelSet.has(l)) {
      labelSet.add(l);
      uniqueLabels.push(cp);
    }
  });

  return (
    <aside className="sidebar">
      <div className="logo">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 22h14a2 2 0 0 0 2-2V7.5L14.5 2H6a2 2 0 0 0-2 2v4"/><polyline points="14 2 14 8 20 8"/><path d="M2 15h10"/><path d="m9 18 3-3-3-3"/></svg>
        <span>Kosh</span>
      </div>
      
      {location.pathname === '/' ? (
        <nav className="categories">
          {/* Note: In the original, categories were handled in the Dashboard component. 
              We'll pass a route-based or state-based approach, but since the old Dashboard 
              had the sidebar categories inside it, let's keep the nav items here, and pass a category state. */}
          {/* Since we use React Router, we'll keep it simple for now, but to perfectly match, we should move the Sidebar into the Dashboard or lift the state up. */}
        </nav>
      ) : (
        <nav className="categories">
          <Link to="/" className="nav-item">← Back to Dashboard</Link>
        </nav>
      )}

      <div style={{ marginTop: 'auto', padding: '16px' }}>
        <button className="nav-item" style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center' }} onClick={toggleTheme}>
          {theme === 'dark' ? (
            <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="4.22" x2="19.78" y2="5.64"/></svg> Light Mode</>
          ) : (
            <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg> Dark Mode</>
          )}
        </button>
      </div>
    </aside>
  );
};

const MainApp = ({ token, logout }: any) => {
  const [data, setData] = useState<any[]>([]);
  const [customPlatforms, setCustomPlatforms] = useState<any[]>([]);
  const [theme, setTheme] = useState('dark');
  const [loading, setLoading] = useState(true);

  const toggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    document.body.setAttribute('data-theme', nextTheme);
    if (token === 'dev-token') {
       window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_SET_THEME', { detail: nextTheme }));
    }
  };

  useEffect(() => {
    // 1. Load from local cache immediately
    const cached = localStorage.getItem('kosh_data_cache');
    if (cached) {
      setData(JSON.parse(cached));
      setLoading(false); // Can show cached data while syncing in background if we wanted, but let's do a strict sync pattern.
    }

    // 2. Fetch from Google Drive or Extension
    if (token === 'dev-token') {
      setLoading(true);
      
      let retries = 0;
      let timeoutId: any = null;
      
      const handleDataReceive = (e: any) => {
        if (timeoutId) clearTimeout(timeoutId);
        const payload = e.detail;
        
        let newLinks = [];
        let newPlatforms = [];
        
        if (Array.isArray(payload)) {
          newLinks = payload;
          newPlatforms = DEFAULT_PLATFORMS;
        } else {
          newLinks = payload.links || [];
          newPlatforms = payload.customPlatforms && payload.customPlatforms.length > 0 
            ? payload.customPlatforms 
            : DEFAULT_PLATFORMS;
            
          if (payload.theme) {
            setTheme(payload.theme);
            document.body.setAttribute('data-theme', payload.theme);
          }
        }
        
        setData(newLinks);
        setCustomPlatforms(newPlatforms);
        localStorage.setItem('kosh_data_cache', JSON.stringify(newLinks));
        setLoading(false);
      };
      
      window.addEventListener('KOSH_WEBAPP_RECEIVE_DATA', handleDataReceive);
      
      const attemptFetch = () => {
        window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_REQUEST_DATA'));
        retries++;
        if (retries < 10) {
          timeoutId = setTimeout(attemptFetch, 500);
        }
      };
      attemptFetch();
      
      const intervalId = setInterval(() => {
        window.dispatchEvent(new CustomEvent('KOSH_WEBAPP_REQUEST_DATA'));
      }, 30000);
      
      return () => {
        window.removeEventListener('KOSH_WEBAPP_RECEIVE_DATA', handleDataReceive);
        clearInterval(intervalId);
      };
    } else if (token) {
      setLoading(true);
      pullFromDrive(token).then((driveData) => {
        setData(driveData);
        localStorage.setItem('kosh_data_cache', JSON.stringify(driveData));
        setLoading(false);
      }).catch(err => {
        console.error("Drive Sync Error:", err);
        setLoading(false);
      });
    }
  }, [token]);

  return (
    <BrowserRouter>
      {/* 
        We pass data and theme downwards. The Dashboard and Settings components 
        will render their own sidebar to perfectly match the old extension structure, 
        or we can just render Routes without a global Sidebar.
        Let's remove the global Sidebar so Dashboard and Settings can perfectly mimic 
        the old layouts (Dashboard.jsx and Options.jsx both had their own <aside> for custom logic).
      */}
      <Routes>
        <Route path="/" element={<Dashboard data={data} loading={loading} customPlatforms={customPlatforms} theme={theme} toggleTheme={toggleTheme} />} />
        <Route path="/settings" element={<Settings customPlatforms={customPlatforms} theme={theme} toggleTheme={toggleTheme} token={token} />} />
      </Routes>
    </BrowserRouter>
  );
};

function App() {
  return (
    <AuthProvider>
      <MainApp />
    </AuthProvider>
  );
}

export default App;
