import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { Login } from './Auth.js';
import { renderWithProviders } from '../../test/test-utils.js';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.unstubAllGlobals();
});

describe('Login', () => {
  it('keeps the password hidden by default and preserves its value when toggled', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Login />);

    const password = screen.getByLabelText('Password');
    expect(password).toHaveAccessibleName('Password');
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveAttribute('autocomplete', 'current-password');

    await user.type(password, 'SecretPass123');
    await user.click(screen.getByRole('button', { name: 'Show password' }));

    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('SecretPass123');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
    expect(password).toHaveValue('SecretPass123');
  });

  it('does not submit the form when the visibility control is clicked', async () => {
    globalThis.fetch = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<Login />);

    await user.type(screen.getByLabelText('Work email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'SecretPass123');
    await user.click(screen.getByRole('button', { name: 'Show password' }));

    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('shows the server authentication error without exposing implementation details', async () => {
    const NativeRequest = globalThis.Request;
    vi.stubGlobal(
      'Request',
      class TestRequest extends NativeRequest {
        constructor(input: RequestInfo | URL, init?: RequestInit) {
          super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
        }
      },
    );
    globalThis.fetch = vi.fn(
      async () =>
        new Response(JSON.stringify({ message: 'Invalid credentials' }), {
          status: 401,
          headers: { 'content-type': 'application/json' },
        }),
    );
    const user = userEvent.setup();
    renderWithProviders(<Login />);
    await user.type(screen.getByLabelText('Work email'), 'user@example.com');
    await user.type(screen.getByLabelText('Password'), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });
});
