import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteBoundary } from './RouteBoundary.js';

function BrokenRoute(): never {
  throw new Error('chunk failed');
}

describe('RouteBoundary', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('shows a recovery action when a route render fails', () => {
    render(
      <RouteBoundary>
        <BrokenRoute />
      </RouteBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Page unavailable');
    expect(screen.getByRole('button', { name: 'Reload page' })).toBeInTheDocument();
  });
});
