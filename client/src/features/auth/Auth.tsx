import type { FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { api, useLoginMutation, useMeQuery } from '../../services/api.js';
import type { Role } from '../../types/index.js';
import { ThemeToggle } from '../../app/theme.js';
import { Loading, MutationError } from '../../components/ui.js';

const errorText = (error: unknown) =>
  typeof error === 'object' && error !== null && 'data' in error
    ? (error as { data?: { message?: string } }).data?.message || 'Request failed'
    : error instanceof Error
      ? error.message
      : 'Request failed';
export function Login() {
  const [login, { isLoading, error }] = useLoginMutation();
  const [email, setEmail] = useState('admin@shreetraders.in');
  const [password, setPassword] = useState('Admin@123');
  const navigate = useNavigate();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await login({ email, password })
      .unwrap()
      .catch(() => undefined);
    if (result) {
      localStorage.setItem('st_token', result.token);
      navigate('/dashboard', { replace: true });
    }
  };
  return (
    <main className="login">
      <div className="login-toolbar">
        <ThemeToggle />
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="brand-mark">ST</div>
        <p className="eyebrow">SHREE TRADERS</p>
        <h1>Business, in control.</h1>
        <p className="muted">Sign in to your operations workspace.</p>
        <label>
          Work email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        <MutationError message={error && errorText(error)} />
        <button className="primary full" disabled={isLoading}>
          {isLoading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
export function Protected({ children }: { children: (user: AuthUser) => ReactNode }) {
  const token = localStorage.getItem('st_token');
  const query = useMeQuery(undefined, { skip: !token });
  const dispatch = useDispatch();
  const navigate = useNavigate();
  useEffect(() => {
    if (token && !query.isLoading && (query.error || !query.data)) {
      localStorage.removeItem('st_token');
      dispatch(api.util.resetApiState());
      navigate('/login', { replace: true });
    }
  }, [dispatch, navigate, query.data, query.error, query.isLoading, token]);
  if (!token) return <Navigate to="/login" replace />;
  if (query.isLoading || query.error || !query.data) return <Loading />;
  return <>{children({ name: query.data.name, role: query.data.role })}</>;
}
export type AuthUser = { name: string; role: Role };
