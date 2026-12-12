// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CinematicLogoIntro, INTRO_SESSION_KEY } from './CinematicLogoIntro';

describe('CinematicLogoIntro', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    vi.useFakeTimers();
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('plays once per session: hold -> radial reveal -> done, and persists session flag', async () => {
    const onRevealStart = vi.fn();
    const onComplete = vi.fn();

    render(<CinematicLogoIntro onRevealStart={onRevealStart} onComplete={onComplete} />);

    const overlay = screen.getByTestId('cinematic-logo-intro');
    expect(overlay.getAttribute('data-phase')).toBe('hold');
    expect(onRevealStart).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });

    expect(screen.getByTestId('cinematic-logo-intro').getAttribute('data-phase')).toBe('reveal');
    expect(onRevealStart).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(screen.queryByTestId('cinematic-logo-intro')).toBeNull();
    expect(window.sessionStorage.getItem(INTRO_SESSION_KEY)).toBe('1');
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('skips immediately on subsequent visits within the same session', () => {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    const onRevealStart = vi.fn();
    const onComplete = vi.fn();

    render(<CinematicLogoIntro onRevealStart={onRevealStart} onComplete={onComplete} />);
    expect(screen.queryByTestId('cinematic-logo-intro')).toBeNull();
    expect(onRevealStart).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('respects prefers-reduced-motion by skipping the expansion animation cleanly', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

    const onRevealStart = vi.fn();
    const onComplete = vi.fn();
    render(<CinematicLogoIntro onRevealStart={onRevealStart} onComplete={onComplete} />);
    expect(screen.queryByTestId('cinematic-logo-intro')).toBeNull();
    expect(onRevealStart).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});
