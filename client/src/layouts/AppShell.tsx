import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingCart,
  Users,
  Warehouse,
  X,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import { api, useLogoutMutation } from '../services/api.js';
import { ThemeToggle } from '../app/theme.js';
import type { AuthUser } from '../features/auth/Auth.js';

const nav: Array<[string, string, typeof LayoutDashboard]> = [
  ['Dashboard', 'dashboard', LayoutDashboard],
  ['Customers', 'customers', Users],
  ['Products', 'products', Package],
  ['Orders', 'orders', ShoppingCart],
  ['Inventory', 'inventory', Warehouse],
  ['Invoices', 'invoices', FileText],
];
export function AppShell({ user, children }: { user: AuthUser; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [logoutRequest] = useLogoutMutation();
  const location = useLocation();
  const active = location.pathname.split('/')[1] || 'dashboard';
  const logout = async () => {
    await logoutRequest()
      .unwrap()
      .catch(() => undefined);
    dispatch(api.util.resetApiState());
    navigate('/login', { replace: true });
  };
  return (
    <div className="app">
      <aside className={open ? 'open' : ''}>
        <div className="logo">
          <div className="brand-mark small">ST</div>
          <span>
            Shree Traders<small>MINI ERP</small>
          </span>
          <button
            className="icon mobile-close"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X />
          </button>
        </div>
        <div className="workspace">
          <span className="dot" /> Main workspace
        </div>
        <nav>
          {nav.map(([label, path, Icon]) => (
            <Link
              key={path}
              className={active === path ? 'active' : ''}
              to={`/${path}`}
              aria-current={active === path ? 'page' : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="side-footer">
          <div className="user-pill">
            <div className="avatar">{user.name[0]}</div>
            <div>
              <b>{user.name}</b>
              <small>{user.role === 'admin' ? 'Administrator' : 'Sales user'}</small>
            </div>
          </div>
          <button className="logout" onClick={logout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <section className="content">
        <header>
          <button className="icon menu" onClick={() => setOpen(true)} aria-label="Open navigation">
            <Menu />
          </button>
          <div>
            <p className="eyebrow">SHREE TRADERS ERP</p>
            <h2>{nav.find((item) => item[1] === active)?.[0] || 'Not found'}</h2>
          </div>
          <div className="header-actions">
            <span className="secure">
              <ShieldCheck size={15} /> Secure session
            </span>
            <ThemeToggle />
          </div>
        </header>
        <div className="page">{children}</div>
      </section>
    </div>
  );
}
