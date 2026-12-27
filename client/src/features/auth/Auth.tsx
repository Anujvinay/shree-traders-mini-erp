import type { FormEvent, ReactNode } from 'react';
import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { Eye, EyeOff } from 'lucide-react';
import { api, useLoginMutation, useMeQuery } from '../../services/api.js';
import type { Role } from '../../types/index.js';
import { ThemeToggle } from '../../app/theme.js';
import { Loading } from '../../components/ui.js';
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
  const [showPassword, setShowPassword] = useState(false);
  const emailId = useId();
  const passwordId = useId();
  const authErrorId = useId();
  const navigate = useNavigate();
  const authenticationError = error ? errorText(error) : undefined;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (isLoading) return;
    const result = await login({ email: email.trim(), password })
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
      <form className="login-card" onSubmit={submit} aria-busy={isLoading}>
        <div className="brand-mark">ST</div>
        <p className="eyebrow">SHREE TRADERS</p>
        <h1>Business, in control.</h1>
        <p className="muted">Sign in to your operations workspace.</p>
        <label>
          Work email
          <input
            id={emailId}
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            maxLength={254}
            autoComplete="username"
            disabled={isLoading}
            aria-invalid={authenticationError ? 'true' : undefined}
            aria-describedby={authenticationError ? authErrorId : undefined}
          />
        </label>
        <div className="password-field">
          <label htmlFor={passwordId}>Password</label>
          <span className="password-input">
            <input
              id={passwordId}
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              maxLength={128}
              autoComplete="current-password"
              disabled={isLoading}
              aria-invalid={authenticationError ? 'true' : undefined}
              aria-describedby={authenticationError ? authErrorId : undefined}
            />
            <button
              type="button"
              className="password-toggle"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setShowPassword((visible) => !visible)}
              disabled={isLoading}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff size={17} aria-hidden="true" />
              ) : (
                <Eye size={17} aria-hidden="true" />
              )}
            </button>
          </span>
        </div>
        {authenticationError && (
          <div id={authErrorId} className="error" role="alert" aria-live="assertive">
            {authenticationError}
          </div>
        )}
        <button type="submit" className="primary full" disabled={isLoading}>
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
