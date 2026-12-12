// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppearanceProvider } from '../lib/appearance';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { FocusModeToggle } from './FocusModeToggle';

describe('FocusModeToggle', () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-focus-mode');
    vi.useRealTimers();
  });

  it('toggles focus mode and plays the eye blink animation on click', () => {
    vi.useFakeTimers();
    render(
      <AppearanceProvider>
        <FocusModeToggle compact />
      </AppearanceProvider>,
    );

    const toggle = screen.getByTestId('focus-mode-toggle');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(document.documentElement.dataset.focusMode).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(document.documentElement.dataset.focusMode).toBe('true');

    act(() => {
      vi.advanceTimersByTime(20);
    });
    const eyeLid = toggle.querySelector('g.focus-eye-lid');
    expect(eyeLid?.getAttribute('data-blinking')).toBe('true');

    act(() => {
      vi.advanceTimersByTime(340);
    });
    expect(eyeLid?.getAttribute('data-blinking')).toBe('false');

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(document.documentElement.dataset.focusMode).toBe('false');
  });
});

describe('ConfirmDeleteModal', () => {
  afterEach(() => {
    cleanup();
  });

  it('renders warning details and invokes cancel or confirm callbacks cleanly', () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmDeleteModal
        open
        onClose={onClose}
        onConfirm={onConfirm}
        title="Delete item?"
        itemName="Homepage Scope"
        consequence="This cannot be undone."
        confirmLabel="Remove"
        cancelLabel="Keep it"
      />,
    );

    expect(screen.getByText('Delete item?')).toBeTruthy();
    expect(screen.getByText(/Homepage Scope/)).toBeTruthy();
    expect(screen.getByText('This cannot be undone.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
