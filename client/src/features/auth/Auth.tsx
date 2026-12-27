import type { FormEvent, ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { api, useLoginMutation, useMeQuery } from '../../services/api.js';
import type { Role } from '../../types/index.js';
import { ThemeToggle } from '../../app/theme.js';
import { Loading, MutationError } from '../../components/ui.js';
import { notify } from '../../components/notifications.js';

const errorText = (error: unknown) =>
  typeof error === 'object' && error !== null && 'data' in error
    ? (error as { data?: { message?: string } }).data?.message || 'Request failed'
    : error instanceof Error
      ? error.message
      : 'Request failed';
export function Login() {
  const [login, { isLoading, error }] = useLoginMutation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const navigate = useNavigate();
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const result = await login({ email, password })
      .unwrap()
      .catch((exception) => {
        notify.error(errorText(exception));
        return undefined;
      });
    if (result) {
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
            maxLength={254}
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            minLength={8}
            maxLength={128}
          />
        </label>
        <MutationError message={error && errorText(error)} />
        <button className="primary full" disabled={isLoading}>
          {isLoading ? 'Signing in\u2026' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
export function Protected({ children }: { children: (user: AuthUser) => ReactNode }) {
  const query = useMeQuery();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  useEffect(() => {
    if (!query.isLoading && (query.error || !query.data)) {
      dispatch(api.util.resetApiState());
      navigate('/login', { replace: true });
    }
  }, [dispatch, navigate, query.data, query.error, query.isLoading]);
  if (query.isLoading || query.error || !query.data) return <Loading />;
  return <>{children({ name: query.data.name, role: query.data.role })}</>;
}
export type AuthUser = { name: string; role: Role };
