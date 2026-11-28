import { useState } from 'react';
import { Activity, ArrowUpRight, Check, Fingerprint, LockKeyhole, LogOut, Shield, Users } from 'lucide-react';

type Tab = 'overview' | 'users' | 'roles' | 'sessions';
const seed = [
  { id: '1', name: 'SuperAdmin', description: 'Full administration', permissions: ['Core.Users.View','Core.Users.Create','Core.Users.Edit','Core.Users.Disable','Core.Roles.View','Core.Roles.Edit','Core.Sessions.View','Core.Sessions.Revoke'] },
  { id: '2', name: 'Property Manager', description: 'Day-to-day workspace access', permissions: ['Core.Users.View','Core.Roles.View','Core.Sessions.View'] },
  { id: '3', name: 'Read Only', description: 'View-only access', permissions: ['Core.Users.View','Core.Roles.View'] }
];

export default function StaticPreview() {
  const [entered,setEntered]=useState(false);
  const [tab,setTab]=useState<Tab>('overview');
  const [roles,setRoles]=useState(seed);
  const [selected,setSelected]=useState('1');
  const [revoked,setRevoked]=useState(false);
  const role=roles.find(x=>x.id===selected)??roles[0];
  const nav=[{id:'overview',label:'Overview',icon:Activity},{id:'users',label:'User directory',icon:Users},{id:'roles',label:'Roles & access',icon:Shield},{id:'sessions',label:'Sessions',icon:LockKeyhole}] as const;

  if(!entered) return <div className="login-shell">
    <div className="login-panel">
      <div className="brand-mark"><Fingerprint size={25}/></div>
      <div className="eyebrow">GITHUB PAGES · STATIC PREVIEW</div>
      <h1>Identity &<br/>access<span>.</span></h1>
      <p className="muted">Explore the administration interface using sample users, roles and permissions. No account or credentials are needed.</p>
      <button className="primary full" onClick={()=>setEntered(true)}>Enter preview workspace <ArrowUpRight size={16}/></button>
      <div className="login-foot"><LockKeyhole size={14}/> Preview only · Not connected to authentication</div>
    </div>
    <div className="login-aside"><div className="aside-content"><div className="aside-kicker"><Shield size={16}/> IDENTITY PLATFORM</div><h2>Access should be<br/>intentional.</h2><p>Explore dynamic roles, screen-level permissions and session management in a sample workspace.</p><div className="feature-list"><span><Check size={16}/> Database-driven RBAC model</span><span><Check size={16}/> BFF session design</span><span><Check size={16}/> Auditable access controls</span></div></div><div className="aside-footer">ASP.NET Core 8 · React + TypeScript · SQL Server</div></div>
  </div>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="sidebar-brand"><div className="brand-mark small"><Fingerprint size={20}/></div><div><strong>Identity<span>.</span></strong><small>ACCESS CONTROL</small></div></div>
      <div className="workspace-switch"><div className="workspace-icon"><Shield size={17}/></div><div><strong>Demo Workspace</strong><small>Static sample data</small></div></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav>{nav.map(item=>{const Icon=item.icon;return <button key={item.id} className={'nav-link '+(tab===item.id?'active':'')} onClick={()=>setTab(item.id)}><Icon size={18}/><span>{item.label}</span>{tab===item.id&&<span className="nav-dot"/>}</button>;})}</nav>
      <div className="sidebar-bottom"><div className="help-card"><Shield size={17}/><div><strong>Static preview</strong><small>Actions change sample data only</small></div></div><div className="profile-row"><div className="avatar">DA</div><div className="profile-meta"><strong>Demo Administrator</strong><small>SuperAdmin · Preview</small></div><button className="icon-btn" onClick={()=>setEntered(false)} title="Exit preview"><LogOut size={17}/></button></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><div className="breadcrumbs">Workspace <span>/</span><strong>{nav.find(x=>x.id===tab)?.label}</strong></div><div className="top-actions"><span className="secure-pill"><span/> Static preview</span><div className="avatar mini">DA</div></div></header>
      <div className="page-content">
        <div className="alert error"><LockKeyhole size={15}/> Static preview: no API, identity provider or live session is connected.</div>
        {tab==='overview'&&<section>
          <div className="welcome-banner"><div><div className="eyebrow">IDENTITY OVERVIEW</div><h1>Good to see you, Admin.</h1><p>Explore the Role → Module → Screen → Permission model using sample data.</p><div className="welcome-meta"><span><Shield size={14}/> SuperAdmin sample</span><span><Activity size={14}/> Demo workspace</span></div></div><div className="welcome-art"><div className="art-ring ring-a"/><div className="art-ring ring-b"/><div className="art-lock"><Fingerprint size={54}/></div></div></div>
          <div className="section-title"><div><div className="eyebrow">QUICK ACCESS</div><h2>Administration</h2></div><span className="section-caption">Sample workspace</span></div>
          <div className="quick-grid">{nav.slice(1).map(item=>{const Icon=item.icon;return <button key={item.id} className="quick-card" onClick={()=>setTab(item.id)}><div className="quick-icon"><Icon size={20}/></div><div><strong>{item.label}</strong><p>Explore the {item.label.toLowerCase()} interface.</p></div><ArrowUpRight size={17} className="quick-arrow"/></button>;})}</div>
        </section>}
        {tab==='users'&&<section><div className="page-heading"><div><div className="eyebrow">DIRECTORY</div><h1>User management</h1><p>Sample identity records for the interface preview.</p></div></div><div className="panel"><div className="panel-toolbar"><div><h3>Directory</h3><small>4 sample accounts</small></div></div><div className="table-wrap"><table><thead><tr><th>USER</th><th>STATUS</th><th>EMAIL</th><th>ROLE</th></tr></thead><tbody>{[['Aarav Mehta','Enabled','aarav@example.test','SuperAdmin'],['Maya Sharma','Enabled','maya@example.test','Property Manager'],['Rohan Verma','Enabled','rohan@example.test','Read Only'],['Isha Kapoor','Disabled','isha@example.test','Read Only']].map(row=><tr key={row[2]}><td><strong>{row[0]}</strong></td><td><span className={'status-tag '+(row[1]==='Enabled'?'success':'danger')}><span/>{row[1]}</span></td><td>{row[2]}</td><td>{row[3]}</td></tr>)}</tbody></table></div></div></section>}
        {tab==='roles'&&<section><div className="page-heading"><div><div className="eyebrow">ACCESS MODEL</div><h1>Roles & permissions</h1><p>Toggle grants by module, screen and action (sample state only).</p></div></div><div className="role-layout"><div className="panel role-list"><div className="panel-heading"><h3>Roles</h3><small>{roles.length} roles</small></div>{roles.map(x=><button key={x.id} className={'role-option '+(x.id===selected?'selected':'')} onClick={()=>setSelected(x.id)}><div className="role-symbol"><Shield size={17}/></div><div><strong>{x.name}</strong><small>{x.description}</small></div><span>{x.permissions.length}</span></button>)}</div><div className="panel permissions-panel"><div className="panel-toolbar"><div><h3>{role.name}</h3><small>Core Administration</small></div><span className="permission-count">{role.permissions.length} granted</span></div>{[{screen:'Users',actions:['View','Create','Edit','Disable']},{screen:'Roles',actions:['View','Edit']},{screen:'Sessions',actions:['View','Revoke']}].map(group=><div className="module-group" key={group.screen}><div className="module-title"><strong>{group.screen}</strong><span>CORE MODULE</span></div><div className="screen-row"><div className="screen-name"><strong>{group.screen} screen</strong><small>Core.{group.screen}</small></div><div className="permission-checks">{group.actions.map(action=>{const code='Core.'+group.screen+'.'+action;const checked=role.permissions.includes(code);return <label className={'permission-toggle '+(checked?'checked':'')} key={code}><input type="checkbox" checked={checked} onChange={()=>setRoles(current=>current.map(x=>x.id!==role.id?x:{...x,permissions:checked?x.permissions.filter(v=>v!==code):[...x.permissions,code]}))}/><span>{action}</span></label>;})}</div></div></div>)}</div></div></section>}
        {tab==='sessions'&&<section><div className="page-heading"><div><div className="eyebrow">SESSION SECURITY</div><h1>Session registry</h1><p>Illustrative session data and expiry states.</p></div></div><div className="panel"><div className="panel-toolbar"><div><h3>Browser sessions</h3><small>Idle timeout: 30 minutes · Absolute limit: 8 hours</small></div></div><div className="table-wrap"><table><thead><tr><th>USER</th><th>DEVICE</th><th>LAST ACTIVE</th><th>STATUS</th><th></th></tr></thead><tbody><tr><td><strong>Demo Administrator</strong><small>admin@example.test</small></td><td>Chrome · Windows</td><td>Just now</td><td><span className={'status-tag '+(revoked?'danger':'success')}><span/>{revoked?'Revoked':'Active'}</span></td><td><button className="danger-btn" disabled={revoked} onClick={()=>setRevoked(true)}>Revoke</button></td></tr><tr><td><strong>Maya Sharma</strong><small>maya@example.test</small></td><td>Safari · macOS</td><td>18 minutes ago</td><td><span className="status-tag success"><span/>Active</span></td><td><button className="danger-btn" onClick={event=>{event.currentTarget.textContent='Revoked';event.currentTarget.disabled=true;}}>Revoke</button></td></tr></tbody></table></div></div></section>}
        <footer className="page-footer"><span>Identity & Access Management · UI preview</span><span><LockKeyhole size={13}/> No real authentication/session operations</span></footer>
      </div>
    </main>
  </div>;
}