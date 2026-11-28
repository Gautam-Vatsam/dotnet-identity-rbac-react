import { useEffect, useMemo, useState } from 'react';
import { Activity, ArrowUpRight, BadgeCheck, Ban, Building2, Check, ChevronDown, CircleHelp, Fingerprint, KeyRound, LayoutDashboard, LockKeyhole, LogOut, Menu, RefreshCw, Search, Shield, ShieldCheck, Users, X } from 'lucide-react';
import { api, CurrentUser, login, logout, PermissionItem, RoleResponse } from './api';

type UserRow = { id: string; email: string; displayName: string; isEnabled: boolean; lockoutEnd: string | null };
type SessionRow = { id: string; email: string; displayName: string; createdAtUtc: string; lastSeenAtUtc: string; idleExpiresAtUtc: string; absoluteExpiresAtUtc: string; revokedAtUtc: string | null };
type Tab = 'overview' | 'users' | 'roles' | 'sessions';
const initials = (value: string) => value.split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase();

export default function App() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roleData, setRoleData] = useState<RoleResponse>({ roles: [], catalog: [] });
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [selectedRole, setSelectedRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mobileNav, setMobileNav] = useState(false);

  const can = (permission: string) => user?.permissions.includes(permission) ?? false;
  const activeRole = roleData.roles.find(role => role.id === selectedRole) ?? roleData.roles[0];

  async function loadUser() {
    try { setUser(await api<CurrentUser>('/api/auth/me')); }
    catch { setUser(null); }
    finally { setLoading(false); }
  }

  async function loadTabData() {
    if (!user) return;
    setError('');
    try {
      if (tab === 'users' && can('Core.Users.View'))
        setUsers(await api<UserRow[]>('/api/admin/users'));
      if (tab === 'roles' && can('Core.Roles.View')) {
        const result = await api<RoleResponse>('/api/admin/roles');
        setRoleData(result);
        setSelectedRole(current => result.roles.some(role => role.id === current) ? current : (result.roles[0]?.id ?? ''));
      }
      if (tab === 'sessions' && can('Core.Sessions.View'))
        setSessions(await api<SessionRow[]>('/api/admin/sessions'));
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load data.'); }
  }

  useEffect(() => { void loadUser(); }, []);
  useEffect(() => { void loadTabData(); }, [user, tab]);

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await login(email, password); setPassword(''); await loadUser(); setTab('overview'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Sign in failed.'); }
    finally { setBusy(false); }
  }

  async function handleLogout() {
    try { await logout(); } catch { /* The server session may already have expired. */ }
    setUser(null); setTab('overview');
  }

  async function savePermissions() {
    if (!activeRole) return;
    setBusy(true); setError('');
    try {
      const result = await api<{ permissionCodes: string[] }>('/api/admin/roles/' + activeRole.id + '/permissions', {
        method: 'PUT', body: JSON.stringify({ permissionCodes: activeRole.permissions })
      });
      setRoleData(current => ({
        ...current,
        roles: current.roles.map(role => role.id === activeRole.id ? { ...role, permissions: result.permissionCodes } : role)
      }));
      await loadUser();
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save permissions.'); }
    finally { setBusy(false); }
  }

  async function revokeSession(sessionId: string) {
    setBusy(true); setError('');
    try {
      await api('/api/admin/sessions/' + sessionId, { method: 'DELETE' });
      setSessions(current => current.map(session => session.id === sessionId ? { ...session, revokedAtUtc: new Date().toISOString() } : session));
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to revoke session.'); }
    finally { setBusy(false); }
  }

  const filteredUsers = useMemo(() => users.filter(row =>
    (row.displayName + ' ' + row.email).toLowerCase().includes(search.toLowerCase())), [users, search]);

  if (loading) return <div className="loading-screen"><div className="loader" />Loading secure workspace</div>;

  if (!user) return <div className="login-shell">
    <div className="login-panel">
      <div className="brand-mark"><Fingerprint size={25} /></div>
      <div className="eyebrow">SECURE ACCESS CONSOLE</div>
      <h1>Welcome back<span>.</span></h1>
      <p className="muted">Sign in to manage identities, access roles and review active sessions.</p>
      <form onSubmit={handleLogin} className="login-form">
        <label>Email address</label>
        <input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="username" placeholder="admin@example.com" required />
        <label>Password</label>
        <input type="password" value={password} onChange={event => setPassword(event.target.value)} autoComplete="current-password" placeholder="Enter your password" required />
        {error && <div className="alert error">{error}</div>}
        <button className="primary full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in securely'} <ArrowUpRight size={16} /></button>
      </form>
      <div className="login-foot"><LockKeyhole size={14} /> HttpOnly cookie · CSRF protected</div>
    </div>
    <div className="login-aside">
      <div className="aside-orb orb-one" /><div className="aside-orb orb-two" />
      <div className="aside-content">
        <div className="aside-kicker"><ShieldCheck size={16} /> IDENTITY PLATFORM</div>
        <h2>Access should be<br />intentional.</h2>
        <p>One place to manage people, roles, permissions and session security across your workspace.</p>
        <div className="feature-list"><span><Check size={16} /> Database-driven RBAC</span><span><Check size={16} /> Server-managed sessions</span><span><Check size={16} /> Auditable access controls</span></div>
      </div>
      <div className="aside-footer">.NET 8 · React + TypeScript · SQL Server</div>
    </div>
  </div>;

  const navItems: { id: Tab; label: string; icon: typeof LayoutDashboard; permission?: string }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'users', label: 'User directory', icon: Users, permission: 'Core.Users.View' },
    { id: 'roles', label: 'Roles & access', icon: Shield, permission: 'Core.Roles.View' },
    { id: 'sessions', label: 'Active sessions', icon: Activity, permission: 'Core.Sessions.View' }
  ];
  const availableNav = navItems.filter(item => !item.permission || can(item.permission));

  return <div className="app-shell">
    <aside className={'sidebar ' + (mobileNav ? 'open' : '')}>
      <div className="sidebar-brand"><div className="brand-mark small"><Fingerprint size={20} /></div><div><strong>Identity<span>.</span></strong><small>ACCESS CONTROL</small></div></div>
      <div className="workspace-switch"><div className="workspace-icon"><Building2 size={17} /></div><div><strong>Demo Workspace</strong><small>Single tenant sample</small></div><ChevronDown size={15} /></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{availableNav.map(item => {
        const Icon = item.icon;
        return <button key={item.id} className={'nav-link ' + (tab === item.id ? 'active' : '')} onClick={() => { setTab(item.id); setMobileNav(false); }}>
          <Icon size={18} /><span>{item.label}</span>{tab === item.id && <span className="nav-dot" />}
        </button>;
      })}</nav>
      <div className="sidebar-bottom">
        <div className="help-card"><CircleHelp size={17} /><div><strong>Security guide</strong><small>Review access practices</small></div><ArrowUpRight size={14} /></div>
        <div className="profile-row"><div className="avatar">{initials(user.name || user.email)}</div><div className="profile-meta"><strong>{user.name}</strong><small>{user.email}</small></div><button title="Sign out" className="icon-btn" onClick={handleLogout}><LogOut size={17} /></button></div>
      </div>
    </aside>
    <main className="main-area">
      <header className="topbar">
        <button className="mobile-menu icon-btn" onClick={() => setMobileNav(value => !value)}><Menu size={20} /></button>
        <div className="breadcrumbs">Workspace <span>/</span> <strong>{navItems.find(item => item.id === tab)?.label}</strong></div>
        <div className="top-actions"><span className="secure-pill"><span /> Secure session</span><button className="icon-btn" title="Refresh" onClick={() => void loadTabData()}><RefreshCw size={17} /></button><div className="avatar mini">{initials(user.name || user.email)}</div></div>
      </header>
      <div className="page-content">
        {error && <div className="alert error"><Ban size={16} />{error}<button className="icon-btn" onClick={() => setError('')}><X size={15} /></button></div>}
        {tab === 'overview' && <Overview user={user} can={can} setTab={setTab} />}
        {tab === 'users' && <section>
          <div className="page-heading"><div><div className="eyebrow">DIRECTORY</div><h1>User management</h1><p>Review identities and account status.</p></div><button className="secondary" onClick={() => void loadTabData()}><RefreshCw size={15} /> Refresh</button></div>
          <div className="metric-row"><Metric label="Total users" value={users.length.toString()} icon={Users} /><Metric label="Enabled" value={users.filter(row => row.isEnabled).length.toString()} icon={BadgeCheck} tone="green" /><Metric label="Locked" value={users.filter(row => row.lockoutEnd && new Date(row.lockoutEnd) > new Date()).length.toString()} icon={LockKeyhole} tone="amber" /></div>
          <div className="panel"><div className="panel-toolbar"><div><h3>Directory</h3><small>{filteredUsers.length} accounts</small></div><div className="search-box"><Search size={16} /><input placeholder="Search people…" value={search} onChange={event => setSearch(event.target.value)} /></div></div>
            <div className="table-wrap"><table><thead><tr><th>USER</th><th>STATUS</th><th>EMAIL</th><th>IDENTITY ID</th></tr></thead><tbody>
              {filteredUsers.map(row => <tr key={row.id}><td><div className="user-cell"><div className="avatar">{initials(row.displayName || row.email)}</div><strong>{row.displayName}</strong></div></td><td><span className={'status-tag ' + (row.isEnabled ? 'success' : 'danger')}><span />{row.isEnabled ? 'Enabled' : 'Disabled'}</span></td><td>{row.email}</td><td className="mono">{row.id.slice(0, 8)}…</td></tr>)}
              {!filteredUsers.length && <tr><td colSpan={4} className="empty-state">No users found.</td></tr>}
            </tbody></table></div>
          </div>
        </section>}
        {tab === 'roles' && <section>
          <div className="page-heading"><div><div className="eyebrow">ACCESS MODEL</div><h1>Roles & permissions</h1><p>Grant permissions by module, screen and action — enforced by the API.</p></div><button className="primary" disabled={!can('Core.Roles.Edit') || busy} onClick={() => void savePermissions()}><Check size={16} /> Save changes</button></div>
          <div className="role-layout">
            <div className="panel role-list"><div className="panel-heading"><h3>Roles</h3><small>{roleData.roles.length} roles</small></div>
              {roleData.roles.map(role => <button key={role.id} className={'role-option ' + (activeRole?.id === role.id ? 'selected' : '')} onClick={() => setSelectedRole(role.id)}><div className="role-symbol"><Shield size={17} /></div><div><strong>{role.name}</strong><small>{role.description || 'Workspace role'}</small></div><span>{role.permissions.length}</span></button>)}
            </div>
            <div className="panel permissions-panel"><div className="panel-toolbar"><div><h3>{activeRole?.name ?? 'Select a role'}</h3><small>Screen-level permission matrix</small></div><span className="permission-count">{activeRole?.permissions.length ?? 0} granted</span></div>
              {groupPermissions(roleData.catalog).map(module => <div className="module-group" key={module.module}>
                <div className="module-title"><strong>{module.moduleName}</strong><span>{module.module}</span></div>
                {module.screens.map(screen => <div className="screen-row" key={screen.screen}><div className="screen-name"><strong>{screen.screenName}</strong><small>{screen.screen}</small></div><div className="permission-checks">{screen.items.map(item => {
                  const checked = activeRole?.permissions.includes(item.code) ?? false;
                  return <label className={'permission-toggle ' + (checked ? 'checked' : '')} key={item.code}><input type="checkbox" disabled={!can('Core.Roles.Edit') || !activeRole} checked={checked} onChange={() => setRoleData(current => ({
                    ...current, roles: current.roles.map(role => role.id !== activeRole?.id ? role : {
                      ...role, permissions: checked ? role.permissions.filter(code => code !== item.code) : [...role.permissions, item.code]
                    })
                  }))} /><span>{item.action}</span></label>;
                })}</div></div>)}
              </div>)}
            </div>
          </div>
        </section>}
        {tab === 'sessions' && <section>
          <div className="page-heading"><div><div className="eyebrow">SESSION SECURITY</div><h1>Active sessions</h1><p>Review and revoke server-managed browser sessions.</p></div><button className="secondary" onClick={() => void loadTabData()}><RefreshCw size={15} /> Refresh</button></div>
          <div className="metric-row"><Metric label="Recorded sessions" value={sessions.length.toString()} icon={Activity} /><Metric label="Active" value={sessions.filter(row => !row.revokedAtUtc && new Date(row.idleExpiresAtUtc) > new Date()).length.toString()} icon={ShieldCheck} tone="green" /><Metric label="Revoked" value={sessions.filter(row => !!row.revokedAtUtc).length.toString()} icon={Ban} tone="amber" /></div>
          <div className="panel"><div className="panel-toolbar"><div><h3>Session registry</h3><small>Idle timeout: 30 minutes · Absolute limit: 8 hours</small></div><span className="permission-count">HttpOnly cookie</span></div>
            <div className="table-wrap"><table><thead><tr><th>USER</th><th>CREATED</th><th>LAST ACTIVE</th><th>STATUS</th><th></th></tr></thead><tbody>
              {sessions.map(session => {
                const active = !session.revokedAtUtc && new Date(session.idleExpiresAtUtc) > new Date() && new Date(session.absoluteExpiresAtUtc) > new Date();
                return <tr key={session.id}><td><div className="user-cell"><div className="avatar">{initials(session.displayName || session.email)}</div><div><strong>{session.displayName}</strong><small>{session.email}</small></div></div></td><td>{new Date(session.createdAtUtc).toLocaleString()}</td><td>{new Date(session.lastSeenAtUtc).toLocaleString()}</td><td><span className={'status-tag ' + (active ? 'success' : 'neutral')}><span />{session.revokedAtUtc ? 'Revoked' : active ? 'Active' : 'Expired'}</span></td><td>{active && <button className="danger-btn" disabled={busy} onClick={() => void revokeSession(session.id)}>Revoke</button>}</td></tr>;
              })}
              {!sessions.length && <tr><td colSpan={5} className="empty-state">No sessions found.</td></tr>}
            </tbody></table></div>
          </div>
        </section>}
        <footer className="page-footer"><span>Identity & Access Management</span><span><LockKeyhole size={13} /> Browser tokens disabled · Server-side sessions</span></footer>
      </div>
    </main>
  </div>;
}

function groupPermissions(catalog: PermissionItem[]) {
  const groups: { module: string; moduleName: string; screens: { screen: string; screenName: string; items: PermissionItem[] }[] }[] = [];
  for (const item of catalog) {
    let module = groups.find(group => group.module === item.module);
    if (!module) { module = { module: item.module, moduleName: item.moduleName, screens: [] }; groups.push(module); }
    let screen = module.screens.find(value => value.screen === item.screen);
    if (!screen) { screen = { screen: item.screen, screenName: item.screenName, items: [] }; module.screens.push(screen); }
    screen.items.push(item);
  }
  return groups;
}

function Overview({ user, can, setTab }: { user: CurrentUser; can: (permission: string) => boolean; setTab: (tab: Tab) => void }) {
  const options = [
    { tab: 'users' as Tab, label: 'Manage users', description: 'Review account status and identity records.', icon: Users, enabled: can('Core.Users.View') },
    { tab: 'roles' as Tab, label: 'Configure roles', description: 'Manage module, screen and action permissions.', icon: Shield, enabled: can('Core.Roles.View') },
    { tab: 'sessions' as Tab, label: 'Review sessions', description: 'Inspect active sessions and revoke access.', icon: Activity, enabled: can('Core.Sessions.View') }
  ];
  return <section>
    <div className="welcome-banner"><div><div className="eyebrow">IDENTITY OVERVIEW</div><h1>Good to see you, {user.name.split(' ')[0] || 'there'}.</h1><p>Your workspace access is managed through database-driven role permissions.</p><div className="welcome-meta"><span><ShieldCheck size={14} /> Authenticated</span><span><KeyRound size={14} /> {user.roles.join(', ') || 'No roles'}</span></div></div><div className="welcome-art"><div className="art-ring ring-a" /><div className="art-ring ring-b" /><div className="art-lock"><Fingerprint size={54} /></div></div></div>
    <div className="section-title"><div><div className="eyebrow">QUICK ACCESS</div><h2>Administration</h2></div><span className="section-caption">Based on assigned permissions</span></div>
    <div className="quick-grid">{options.filter(option => option.enabled).map(option => { const Icon = option.icon; return <button key={option.tab} className="quick-card" onClick={() => setTab(option.tab)}><div className="quick-icon"><Icon size={20} /></div><div><strong>{option.label}</strong><p>{option.description}</p></div><ArrowUpRight size={17} className="quick-arrow" /></button>; })}</div>
    <div className="info-strip"><div className="info-icon"><LockKeyhole size={18} /></div><div><strong>Token handling by design</strong><p>The browser receives only a protected HttpOnly session cookie. No access or refresh token is exposed to JavaScript or browser storage.</p></div><span className="verified"><Check size={14} /> BFF session</span></div>
  </section>;
}

function Metric({ label, value, icon: Icon, tone = 'blue' }: { label: string; value: string; icon: typeof Users; tone?: string }) {
  return <div className="metric-card"><div className={'metric-icon ' + tone}><Icon size={18} /></div><div><small>{label}</small><strong>{value}</strong></div><ArrowUpRight size={15} className="metric-arrow" /></div>;
}