import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AuthCtx } from './lib/auth.js';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { api, useApi } from './lib/api.js';
import { MetaContext } from './lib/filters.jsx';
import { ROLE_LABEL } from './lib/format.js';
import { Icon, Loading, ErrorBox } from './components/ui.jsx';
import { DetailsProvider } from './components/Details.jsx';
import SearchBox from './components/SearchBox.jsx';
import Logo from './components/Logo.jsx';
import AuthScreen from './pages/AuthScreen.jsx';
import Overview from './pages/Overview.jsx';
import Categories from './pages/Categories.jsx';
import ContentTeam from './pages/ContentTeam.jsx';
import AuditTeam from './pages/AuditTeam.jsx';
import ErrorAnalysis from './pages/ErrorAnalysis.jsx';
import FollowUps from './pages/FollowUps.jsx';
import Upload from './pages/Upload.jsx';
import Reports from './pages/Reports.jsx';
import Settings from './pages/Settings.jsx';
import Notes from './pages/Notes.jsx';
import Gaps from './pages/Gaps.jsx';
const SourceView = lazy(() => import('./pages/SourceView.jsx')); // the source PDF with the value marked (opened in a new tab)

const PERMS = { upload: ['admin', 'manager', 'leader'], undoUpload: ['admin', 'manager'], report: ['admin', 'manager', 'leader'], settings: ['admin'], users: ['admin'] };

const NAV = [
  ['/', 'Overview', 'overview'], ['/content', 'Product Team', 'users'], ['/categories', 'Category Performance', 'table'], ['/audit', 'Audit Team', 'audit'], ['/errors', 'Error Analysis', 'error'], ['/gaps', 'Gap & Similar', 'gap'],
  ['/follow-ups', 'PT & Re-Audit', 'clock'], ['/upload', 'Upload Audit Files', 'upload'], ['/reports', 'Weekly Reports', 'report'], ['/notes', 'Feedback board', 'note'], ['/settings', 'Settings', 'settings'],
];

/** Light / Dark / Auto (follows the computer). Remembered in this browser. */
function applyTheme(t) { const el = document.documentElement; if (t === 'light' || t === 'dark') el.dataset.theme = t; else delete el.dataset.theme; }
try { applyTheme(localStorage.getItem('theme')); } catch { /* storage blocked: stay on Auto */ }
function ThemeSwitch() {
  const [t, setT] = useState(() => { try { return localStorage.getItem('theme') || 'auto'; } catch { return 'auto'; } });
  const pick = (v) => { setT(v); applyTheme(v); try { localStorage.setItem('theme', v); } catch { /* ignore */ } };
  return (
    <div className="theme" role="group" aria-label="Colour theme">
      {[['light', '☀ Light'], ['dark', '☾ Dark'], ['auto', 'Auto']].map(([v, label]) => <button key={v} className={t === v ? 'on' : ''} aria-pressed={t === v} onClick={() => pick(v)} title={v === 'auto' ? 'Follow the computer setting' : undefined}>{label}</button>)}
    </div>
  );
}

/** Top-right profile button: the signed-in person's initials, name and role; opens a small menu with Sign out. */
function ProfileMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false); const box = useRef();
  useEffect(() => {
    if (!open) return undefined;
    const out = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  const initials = String(user.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  return (
    <div className="profile" ref={box}>
      <button className="profile-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="profile-av" aria-hidden="true">{initials}</span>
        <span className="profile-who"><b>{user.name}</b><span>{ROLE_LABEL[user.role]}</span></span>
        <svg className="profile-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="profile-menu" role="menu">
          <div className="profile-menu-h"><span className="profile-av" aria-hidden="true">{initials}</span><div><b>{user.name}</b><div className="muted">{ROLE_LABEL[user.role]}</div></div></div>
          <button role="menuitem" className="profile-item" onClick={onLogout}><Icon name="logout" /> Sign out</button>
        </div>
      )}
    </div>
  );
}

function Shell({ user, onLogout }) {
  const meta = useApi('/api/meta'); const [open, setOpen] = useState(false); const loc = useLocation();
  const board = !!user.developer || user.role === 'manager'; // Feedback board: developer accounts + Audit Managers only
  const notes = useApi('/api/notes/count', undefined, { skip: !board }); const reloadNotes = notes.reload;
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => { window.addEventListener('notes-changed', reloadNotes); return () => window.removeEventListener('notes-changed', reloadNotes); }, [reloadNotes]);
  useEffect(() => { if (!board) return undefined; const t = setInterval(reloadNotes, 5 * 60 * 1000); return () => clearInterval(t); }, [reloadNotes, board]); // new notes from others show up without a refresh
  if (meta.loading && !meta.data) return <div className="auth"><Loading /></div>;
  if (meta.error) return <div className="auth"><div style={{ maxWidth: 480 }}><ErrorBox error={meta.error} retry={meta.reload} /></div></div>;
  const m = { ...meta.data, reload: meta.reload };
  return (
    <MetaContext.Provider value={m}>
      <DetailsProvider>
        <div className="app">
          <div className="topbar"><button className="btn small" aria-label="Open menu" onClick={() => setOpen(true)}><Icon name="menu" /></button><Logo /><b>Audit Performance</b></div>
          <nav className={`side ${open ? 'open' : ''}`} aria-label="Main">
            <div className="brand"><Logo /><span className="brand-app">Audit Performance</span></div>
            <div className="nav">{NAV.filter(([to]) => to !== '/notes' || board).map(([to, label, icon]) => (
              <NavLink key={to} to={{ pathname: to, search: loc.search }} end={to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}><Icon name={icon} />{label}{to === '/notes' && notes.data?.open > 0 && <span className="nav-count" title={`${notes.data.open} open note(s)`}>{notes.data.open}</span>}</NavLink>))}</div>
            <div className="side-foot">
              <ThemeSwitch />
            </div>
          </nav>
          <main className="main" id="main">
            <header className="appbar">
              <div className="searchbar"><SearchBox /></div>
              <ProfileMenu user={user} onLogout={onLogout} />
            </header>
            <div className={loc.pathname === '/' ? 'page' : 'page page-x'} key={loc.pathname}><Routes>
              <Route path="/" element={<Overview />} /><Route path="/content" element={<ContentTeam />} /><Route path="/categories" element={<Categories />} /><Route path="/audit" element={<AuditTeam />} />
              <Route path="/errors" element={<ErrorAnalysis />} /><Route path="/gaps" element={<Gaps />} /><Route path="/follow-ups" element={<FollowUps />} /><Route path="/records" element={<Navigate to="/" replace />} />
              <Route path="/upload" element={<Upload />} /><Route path="/reports" element={<Reports />} /><Route path="/settings" element={<Settings />} />{board && <Route path="/notes" element={<Notes />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes></div>
          </main>
        </div>
      </DetailsProvider>
    </MetaContext.Provider>
  );
}

function Root() {
  const [state, setState] = useState({ loading: true, user: null, needsSetup: false, error: null });
  const refresh = useCallback(() => api.get('/api/auth/status').then((s) => setState({ loading: false, user: s.user, needsSetup: s.needsSetup, error: null })).catch((error) => setState({ loading: false, user: null, needsSetup: false, error })), []);
  useEffect(() => { refresh(); const h = () => setState((s) => ({ ...s, user: null })); window.addEventListener('auth-expired', h); return () => window.removeEventListener('auth-expired', h); }, [refresh]);
  const logout = async () => { try { await api.post('/api/auth/logout'); } catch { /* ignore */ } setState((s) => ({ ...s, user: null })); };
  if (state.loading) return <div className="auth"><Loading /></div>;
  if (state.error) return <div className="auth"><div style={{ maxWidth: 480 }}><ErrorBox error={state.error} retry={refresh} /></div></div>;
  if (!state.user) return <AuthScreen needsSetup={state.needsSetup} onDone={refresh} />;
  if (window.location.pathname === '/source-view') return <Suspense fallback={<div className="auth"><Loading /></div>}><SourceView /></Suspense>;
  const auth = { user: state.user, can: (p) => (PERMS[p] || []).includes(state.user.role), refresh };
  return <AuthCtx.Provider value={auth}><Shell user={state.user} onLogout={logout} /></AuthCtx.Provider>;
}

export default function App() { return <BrowserRouter><Root /></BrowserRouter>; }
