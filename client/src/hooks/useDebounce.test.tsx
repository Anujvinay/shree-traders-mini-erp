import { StrictMode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDebounce } from './useDebounce.js';

describe('useDebounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it('returns the initial value immediately and updates after 350ms', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: 'initial' },
    });
    expect(result.current).toBe('initial');
    rerender({ value: 'next' });
    expect(result.current).toBe('initial');
    act(() => vi.advanceTimersByTime(349));
    expect(result.current).toBe('initial');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('next');
  });

  it('keeps only the latest rapid value and supports clearing', () => {
    const { result, rerender } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: '' },
    });
    rerender({ value: 'r' });
    rerender({ value: 'ri' });
    rerender({ value: 'rice' });
    act(() => vi.advanceTimersByTime(350));
    expect(result.current).toBe('rice');
    rerender({ value: '' });
    act(() => vi.advanceTimersByTime(350));
    expect(result.current).toBe('');
  });

  it('cleans timers on unmount and works under Strict Mode', () => {
    const { unmount } = renderHook(({ value }) => useDebounce(value), {
      initialProps: { value: 'start' },
      wrapper: StrictMode,
    });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('honors a changed delay', () => {
    const { result, rerender } = renderHook(({ value, delay }) => useDebounce(value, delay), {
      initialProps: { value: 'start', delay: 100 },
    });
    rerender({ value: 'changed', delay: 100 });
    act(() => vi.advanceTimersByTime(99));
    expect(result.current).toBe('start');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe('changed');
  });
});
