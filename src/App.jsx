import { useCallback, useEffect, useMemo, useState } from 'react';
import { API_BASE_URL, apiRequest, ApiError } from './api.js';

const SESSION_KEY = 'slotwise.session.v1';

function readSession() {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (!value?.accessToken || !value?.role || (value.expiresAt && value.expiresAt <= Date.now())) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }
    return value;
  } catch {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
}

function saveSession(auth) {
  const session = {
    accessToken: auth.accessToken,
    tokenType: auth.tokenType,
    userId: auth.userId,
    name: auth.name,
    email: auth.email,
    role: auth.role,
    expiresAt: Date.now() + Number(auth.expiresInSeconds || 3600) * 1000,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function isUpcoming(value) {
  return new Date(value).getTime() > Date.now();
}

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U';
}

function App() {
  const [session, setSession] = useState(readSession);
  const [authMode, setAuthMode] = useState('login');

  const handleAuth = (auth) => setSession(saveSession(auth));
  const logout = () => {
    localStorage.removeItem(SESSION_KEY);
    setSession(null);
    setAuthMode('login');
  };

  if (!session) {
    return <AuthScreen mode={authMode} setMode={setAuthMode} onAuthenticated={handleAuth} />;
  }
  return <Dashboard session={session} onLogout={logout} />;
}

function AuthScreen({ mode, setMode, onAuthenticated }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('USER');
  const [managerInvitationCode, setManagerInvitationCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const register = mode === 'register';

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (register && password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (register && password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }
    if (register && role === 'MANAGER' && !managerInvitationCode.trim()) {
      setError('A manager invitation code is required.');
      return;
    }
    setBusy(true);
    try {
      const result = await apiRequest(register ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        body: register
          ? {
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              role,
              ...(role === 'MANAGER' ? { managerInvitationCode: managerInvitationCode.trim() } : {}),
            }
          : { email: email.trim(), password },
      });
      onAuthenticated(result);
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-intro">
        <div className="brand brand-light"><span className="brand-mark">S</span><span>slotwise</span></div>
        <div className="intro-copy">
          <p className="eyebrow eyebrow-light">SLOT BOOKING MANAGEMENT</p>
          <h1>Make time<br />work better.</h1>
          <p className="intro-subtitle">A simple, reliable way to manage availability, reserve time slots, and keep every booking organised.</p>
        </div>
        <div className="intro-foot"><span className="live-dot" /> Connected to the booking service</div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="mobile-brand brand"><span className="brand-mark">S</span><span>slotwise</span></div>
          <p className="eyebrow">WELCOME</p>
          <h2>{register ? 'Create your account' : 'Sign in to continue'}</h2>
          <p className="muted auth-description">{register ? 'Create a user account or register as an approved manager.' : 'Access your bookings and manage your schedule.'}</p>

          <form onSubmit={submit} className="form-stack">
            {register && (
              <label className="field-label">Full name
                <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" placeholder="Your full name" maxLength={120} required />
              </label>
            )}
            {register && (
              <label className="field-label">Account role
                <select
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value);
                    setManagerInvitationCode('');
                    setError('');
                  }}
                >
                  <option value="USER">User</option>
                  <option value="MANAGER">Manager</option>
                </select>
              </label>
            )}
            {register && role === 'MANAGER' && (
              <label className="field-label">Manager invitation code
                <input
                  type="password"
                  value={managerInvitationCode}
                  onChange={(e) => setManagerInvitationCode(e.target.value)}
                  autoComplete="off"
                  placeholder="Enter the code provided by your administrator"
                  maxLength={256}
                  required
                />
              </label>
            )}
            <label className="field-label">Email address
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" maxLength={190} required />
            </label>
            <label className="field-label">Password
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={register ? 'new-password' : 'current-password'} placeholder={register ? 'At least 8 characters' : 'Enter your password'} minLength={register ? 8 : 1} maxLength={72} required />
            </label>
            {register && (
              <label className="field-label">Confirm password
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" placeholder="Re-enter your password" minLength={8} maxLength={72} required />
              </label>
            )}
            {error && <div className="notice notice-error" role="alert">{error}</div>}
            <button className="button button-primary button-full" type="submit" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
              {!busy && <span aria-hidden="true">→</span>}
            </button>
          </form>

          <div className="auth-switch">
            {register ? 'Already have an account?' : 'New to Slotwise?'}{' '}
            <button className="text-button" type="button" onClick={() => { setError(''); setRole('USER'); setManagerInvitationCode(''); setMode(register ? 'login' : 'register'); }}>
              {register ? 'Sign in' : 'Create account'}
            </button>
          </div>
          <p className="auth-note">User registration is open. Manager registration requires an invitation code issued by the system administrator. The backend verifies this code before granting manager access.</p>
        </div>
        <footer className="auth-footer">Slotwise · Slot Booking Management System</footer>
      </section>
    </main>
  );
}

function Dashboard({ session, onLogout }) {
  const manager = session.role === 'MANAGER';
  const [activeTab, setActiveTab] = useState('slots');
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showCreate, setShowCreate] = useState(false);

  const reload = useCallback(() => setRefreshKey((value) => value + 1), []);

  useEffect(() => {
    let active = true;
    async function load() {
      setError('');
      setRefreshing(true);
      try {
        const requests = [apiRequest('/api/slots?availableOnly=false', { token: session.accessToken })];
        requests.push(apiRequest(manager ? '/api/manager/bookings' : '/api/bookings/me', { token: session.accessToken }));
        const [slotData, bookingData] = await Promise.all(requests);
        if (!active) return;
        setSlots(Array.isArray(slotData) ? slotData : []);
        setBookings(Array.isArray(bookingData) ? bookingData : []);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load dashboard data.');
        if (err instanceof ApiError && err.status === 401) {
          setError('Your session has expired. Sign out and sign in again.');
        }
      } finally {
        if (active) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }
    load();
    return () => { active = false; };
  }, [session.accessToken, manager, refreshKey]);

  const availableSlots = useMemo(() => slots.filter((slot) => slot.status === 'AVAILABLE' && !slot.booked && isUpcoming(slot.startTime)), [slots]);
  const blockedSlots = useMemo(() => slots.filter((slot) => slot.status === 'BLOCKED'), [slots]);
  const upcomingBookings = useMemo(() => bookings.filter((booking) => isUpcoming(booking.startTime)), [bookings]);

  function announce(message, type = 'success') {
    setNotice({ message, type });
    window.setTimeout(() => setNotice(null), 4200);
  }

  async function bookSlot(slot) {
    setNotice(null);
    try {
      await apiRequest(`/api/bookings/${slot.id}`, { method: 'POST', token: session.accessToken });
      announce(`Your booking for ${slot.resourceName} has been confirmed.`);
      reload();
    } catch (err) {
      announce(err.message || 'Booking failed.', 'error');
      reload();
    }
  }

  async function toggleSlot(slot) {
    setNotice(null);
    const action = slot.status === 'BLOCKED' ? 'unblock' : 'block';
    try {
      await apiRequest(`/api/slots/${slot.id}/${action}`, { method: 'PATCH', token: session.accessToken });
      announce(action === 'block' ? 'Slot blocked successfully.' : 'Slot is available again.');
      reload();
    } catch (err) {
      announce(err.message || 'Could not update slot.', 'error');
      reload();
    }
  }

  async function createSlot(payload) {
    await apiRequest('/api/slots', { method: 'POST', token: session.accessToken, body: payload });
    setShowCreate(false);
    announce('New slot created successfully.');
    reload();
  }

  const title = activeTab === 'slots' ? (manager ? 'Slot management' : 'Find a slot') : (manager ? 'All bookings' : 'My bookings');

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">S</span><span>slotwise</span></div>
        <div className="side-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <button className={`nav-item ${activeTab === 'slots' ? 'active' : ''}`} onClick={() => setActiveTab('slots')}>
            <NavIcon type="calendar" /> <span>{manager ? 'Manage slots' : 'Available slots'}</span>
          </button>
          <button className={`nav-item ${activeTab === 'bookings' ? 'active' : ''}`} onClick={() => setActiveTab('bookings')}>
            <NavIcon type="ticket" /> <span>{manager ? 'All bookings' : 'My bookings'}</span>
            <span className="nav-count">{bookings.length}</span>
          </button>
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon">?</div>
            <strong>Need a hand?</strong>
            <span>Contact your system administrator for account support.</span>
          </div>
          <div className="side-user">
            <div className="avatar">{initials(session.name)}</div>
            <div className="side-user-info"><strong>{session.name}</strong><span>{session.role}</span></div>
            <button className="icon-button logout-button" title="Sign out" aria-label="Sign out" onClick={onLogout}><NavIcon type="logout" /></button>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-divider">/</span><strong>{title}</strong></div>
          <div className="topbar-right"><span className="role-pill"><span className="role-dot" />{session.role}</span><span className="topbar-date">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date())}</span></div>
        </header>

        <div className="page-content">
          <section className="page-heading">
            <div>
              <p className="eyebrow">{manager ? 'MANAGER WORKSPACE' : 'USER WORKSPACE'}</p>
              <h1>{activeTab === 'slots' ? (manager ? 'Manage your slots' : 'Find your time') : (manager ? 'Booking overview' : 'Your bookings')}</h1>
              <p className="muted">{activeTab === 'slots'
                ? (manager ? 'Create availability and control which time slots can be booked.' : 'Explore upcoming availability and reserve a time that works for you.')
                : (manager ? 'Review reservations made across all available resources.' : 'Keep track of your reservations and their current status.')}</p>
            </div>
            <button className="button button-quiet" onClick={reload} disabled={refreshing}>
              <NavIcon type="refresh" /> {refreshing ? 'Refreshing…' : 'Refresh'}
            </button>
          </section>

          <section className="stats-grid" aria-label="Booking statistics">
            <StatCard label={manager ? 'Total upcoming slots' : 'Available slots'} value={manager ? slots.length : availableSlots.length} hint={manager ? 'Across all resources' : 'Ready to be reserved'} icon="calendar" />
            <StatCard label={manager ? 'Confirmed bookings' : 'My bookings'} value={bookings.length} hint={manager ? 'Reservations received' : 'Your booking history'} icon="ticket" />
            <StatCard label={manager ? 'Blocked slots' : 'Upcoming bookings'} value={manager ? blockedSlots.length : upcomingBookings.length} hint={manager ? 'Not open for booking' : 'Scheduled for the future'} icon="clock" />
          </section>

          {notice && <div className={`notice notice-${notice.type}`} role="status">{notice.message}<button className="notice-close" aria-label="Dismiss notification" onClick={() => setNotice(null)}>×</button></div>}
          {error && <div className="notice notice-error" role="alert">{error}<button className="notice-close" aria-label="Dismiss error" onClick={() => setError('')}>×</button></div>}

          <section className="content-card">
            <div className="content-card-head">
              <div><h2>{activeTab === 'slots' ? 'Slot schedule' : 'Booking records'}</h2><p className="muted">{activeTab === 'slots' ? `${slots.length} slot${slots.length === 1 ? '' : 's'} in the current schedule` : `${bookings.length} booking${bookings.length === 1 ? '' : 's'} found`}</p></div>
              {manager && activeTab === 'slots' && <button className="button button-primary" onClick={() => setShowCreate(true)}><span className="plus">+</span> Create slot</button>}
            </div>

            {loading ? <LoadingState /> : activeTab === 'slots' ? (
              slots.length === 0 ? <EmptyState title="No slots yet" text={manager ? 'Create your first slot to make time available for booking.' : 'There are no upcoming slots at the moment. Check again later.'} /> : (
                <div className="table-wrap"><table className="data-table">
                  <thead><tr><th>RESOURCE</th><th>DATE & TIME</th><th>STATUS</th><th>{manager ? 'BOOKING' : 'ACTION'}</th></tr></thead>
                  <tbody>{slots.map((slot) => <tr key={slot.id}>
                    <td><div className="resource-cell"><div className="resource-icon"><NavIcon type="calendar" /></div><div><strong>{slot.resourceName}</strong><span>Slot #{slot.id}</span></div></div></td>
                    <td><div className="time-cell"><strong>{formatDate(slot.startTime)}</strong><span>Until {formatDate(slot.endTime)}</span></div></td>
                    <td><StatusBadge status={slot.booked ? 'BOOKED' : slot.status} /></td>
                    <td>{manager ? (
                      <button className={`button button-small ${slot.status === 'BLOCKED' ? 'button-outline' : 'button-danger-quiet'}`} disabled={slot.booked || !isUpcoming(slot.startTime)} onClick={() => toggleSlot(slot)}>
                        {slot.status === 'BLOCKED' ? 'Unblock' : slot.booked ? 'Booked' : 'Block slot'}
                      </button>
                    ) : (
                      <button className="button button-small button-primary" disabled={slot.booked || slot.status !== 'AVAILABLE' || !isUpcoming(slot.startTime)} onClick={() => bookSlot(slot)}>
                        {slot.booked ? 'Booked' : slot.status !== 'AVAILABLE' ? 'Unavailable' : !isUpcoming(slot.startTime) ? 'Started' : 'Book slot'}
                      </button>
                    )}</td>
                  </tr>)}</tbody>
                </table></div>
              )
            ) : (
              bookings.length === 0 ? <EmptyState title="No bookings found" text={manager ? 'Confirmed reservations will appear here when users book a slot.' : 'You have not booked any slots yet. Explore the slot schedule to get started.'} /> : (
                <div className="table-wrap"><table className="data-table booking-table">
                  <thead><tr><th>RESOURCE</th><th>DATE & TIME</th>{manager && <th>BOOKED BY</th>}<th>BOOKED ON</th><th>STATUS</th></tr></thead>
                  <tbody>{bookings.map((booking) => <tr key={booking.bookingId}>
                    <td><div className="resource-cell"><div className="resource-icon"><NavIcon type="ticket" /></div><div><strong>{booking.resourceName}</strong><span>Booking #{booking.bookingId} · Slot #{booking.slotId}</span></div></div></td>
                    <td><div className="time-cell"><strong>{formatDate(booking.startTime)}</strong><span>Until {formatDate(booking.endTime)}</span></div></td>
                    {manager && <td><div className="time-cell"><strong>{booking.userName}</strong><span>{booking.userEmail}</span></div></td>}
                    <td><span className="booked-on">{formatDate(booking.bookedAt)}</span></td>
                    <td><StatusBadge status={booking.status} /></td>
                  </tr>)}</tbody>
                </table></div>
              )
            )}
          </section>
          <footer className="page-footer"><span>Slotwise · Slot Booking Management System</span><span>Connected API <span className="footer-dot" /> <span className="api-host">{new URL(API_BASE_URL).host}</span></span></footer>
        </div>
      </main>

      {showCreate && <CreateSlotModal onClose={() => setShowCreate(false)} onCreate={createSlot} />}
    </div>
  );
}

function CreateSlotModal({ onClose, onCreate }) {
  const [resourceName, setResourceName] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
      setError('End time must be later than start time.');
      return;
    }
    if (start <= new Date()) {
      setError('Choose a start time in the future.');
      return;
    }
    setBusy(true);
    try {
      await onCreate({ resourceName: resourceName.trim(), startTime: start.toISOString(), endTime: end.toISOString() });
    } catch (err) {
      setError(err.message || 'Could not create the slot.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-slot-title">
        <div className="modal-head"><div><p className="eyebrow">SLOT MANAGEMENT</p><h2 id="create-slot-title">Create a new slot</h2><p className="muted">Set a resource and a time range for users to book.</p></div><button className="icon-button modal-close" aria-label="Close" onClick={onClose}>×</button></div>
        <form className="form-stack" onSubmit={submit}>
          <label className="field-label">Resource name<input value={resourceName} onChange={(e) => setResourceName(e.target.value)} placeholder="e.g. Consultation Room A" maxLength={120} required /></label>
          <div className="form-grid"><label className="field-label">Start time<input type="datetime-local" value={startTime} onChange={(e) => setStartTime(e.target.value)} required /></label><label className="field-label">End time<input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} required /></label></div>
          <p className="helper-text">Times are submitted to the backend as ISO-8601 timestamps. Overlapping slots for the same resource are rejected by the database.</p>
          {error && <div className="notice notice-error" role="alert">{error}</div>}
          <div className="modal-actions"><button className="button button-quiet" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create slot'}</button></div>
        </form>
      </section>
    </div>
  );
}

function StatCard({ label, value, hint, icon }) {
  return <article className="stat-card"><div className="stat-top"><span>{label}</span><span className="stat-icon"><NavIcon type={icon} /></span></div><div className="stat-value">{value}</div><div className="stat-hint">{hint}</div></article>;
}

function StatusBadge({ status }) {
  const normalized = String(status || '').toUpperCase();
  const kind = normalized === 'AVAILABLE' ? 'available' : normalized === 'BLOCKED' ? 'blocked' : normalized === 'BOOKED' || normalized === 'CONFIRMED' ? 'booked' : 'neutral';
  const label = normalized === 'CONFIRMED' ? 'Confirmed' : normalized.charAt(0) + normalized.slice(1).toLowerCase();
  return <span className={`status-badge status-${kind}`}><span />{label}</span>;
}

function LoadingState() {
  return <div className="loading-state"><span className="spinner" /><span>Loading live data from the backend…</span></div>;
}

function EmptyState({ title, text }) {
  return <div className="empty-state"><div className="empty-icon"><NavIcon type="calendar" /></div><h3>{title}</h3><p>{text}</p></div>;
}

function NavIcon({ type }) {
  const paths = {
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
    ticket: <><path d="M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" /><path d="M13 5v2m0 3v2m0 3v2" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    refresh: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  };
  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[type] || paths.calendar}</svg>;
}

export default App;
