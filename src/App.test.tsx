// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MemoryRouter } from 'react-router-dom';

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => store.clear(),
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() {
      return store.size;
    },
  };
}

describe('BriefReady experience', () => {
  beforeEach(() => {
    const storage = memoryStorage();
    Object.defineProperty(window, 'localStorage', { value: storage, configurable: true });
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });

    // The demo workspace must work without an authenticated session.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ user: null }),
      })),
    );

    window.history.pushState({}, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('presents the editorial landing page and completes the demo workflow', async () => {
    render(<App />);

    expect(screen.getByText('The Project Clarity Workspace')).toBeTruthy();
    expect(screen.getByText(/Great projects begin with/)).toBeTruthy();
    expect(screen.getByText(/Turn vague client messages into clear project briefs/)).toBeTruthy();
    expect(screen.getByText(/One message in/)).toBeTruthy();

    const demoLinks = screen.getAllByRole('link', { name: /Explore a Demo/i });
    await act(async () => {
      fireEvent.click(demoLinks[0]);
    });

    expect(await screen.findByText("Let's understand your project.")).toBeTruthy();

    const textarea = screen.getByLabelText('Client Request Message');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Example request/i }));
    });
    expect((textarea as HTMLTextAreaElement).value).toContain('clothing brand');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Analyze request/i }));
      await new Promise((resolve) => setTimeout(resolve, 500));
    });

    expect(await screen.findByText('What do we actually know?')).toBeTruthy();
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Unclear').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Missing').length).toBeGreaterThan(0);
    expect(screen.getByText('Project Passport')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: /Project readiness breakdown/i })).toBeTruthy();
    expect(screen.getByText('Requirement dependencies')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: /Dependency resolution progress/i })).toBeTruthy();
    expect(screen.getByText(/Everything here was explicitly written by the client/)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Prepare the brief/i }));
    });
    expect((await screen.findAllByText('Project brief')).length).toBeGreaterThan(0);
    expect(screen.getByText('Confirmed facts only')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Show deliverables checklist/i }));
    expect(await screen.findByText('Confirmed deliverables')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Show change request analyzer/i }));
    expect(await screen.findByText('Change request analyzer')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Client change request'), {
      target: {
        value: 'Can we also add a client portal and launch 2 weeks earlier within the same budget?',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Analyze change impact/i }));
    expect(await screen.findByText(/Timeline risk: high/i)).toBeTruthy();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /^Ask the client$/ }));
    });
    expect(await screen.findByText('Before you say yes, ask these.')).toBeTruthy();

    const replyBox = screen.getByLabelText('Client reply message');
    fireEvent.change(replyBox, {
      target: {
        value: 'We need 8 pages, budget is $4,000, launch by March 15, using Stripe, hosted on Vercel with 2 revision rounds.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply client reply/i }));
    expect((await screen.findAllByText(/Resolved \d+ pending clarification/i)).length).toBeGreaterThan(0);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /New request/i }));
    });
    expect(await screen.findByText("Let's understand your project.")).toBeTruthy();

    // Verify sidebar navigation items in exact requested order
    const navLinks = Array.from(document.querySelectorAll('aside nav a')).map((el) => el.textContent?.trim());
    expect(navLinks).toEqual([
      'Create New Brief',
      'Dashboard',
      'My Projects',
      'Scope Changes',
      'Version History',
      'Proposals',
      'Profile',
      'Settings & Themes',
    ]);

    // Collapsing the sidebar must collapse the theme toggle into an icon button
    const collapseBtn = screen.getByRole('button', { name: /Collapse sidebar/i });
    fireEvent.click(collapseBtn);
    const expandBtn = screen.getByRole('button', { name: /Expand sidebar/i });
    expect(expandBtn).toBeTruthy();
    const themeToggle = screen.getAllByRole('button', { name: /Activate to switch theme/i })[0];
    expect(themeToggle.className).toContain('icon-btn');
    fireEvent.click(expandBtn);
    expect(screen.getByRole('button', { name: /Collapse sidebar/i })).toBeTruthy();
  }, 20000);

  it('switches landing sections cleanly one at a time on a single scroll or arrow key press', () => {
    vi.useFakeTimers();
    try {
      const { container } = render(<App />);
      const bg = container.querySelector('.landing-bg') as HTMLElement;
      const sections = Array.from(container.querySelectorAll('.landing-section')) as HTMLElement[];
      expect(bg?.getAttribute('data-slide')).toBe('0');
      expect(sections.map((el) => el.getAttribute('data-state'))).toEqual(['active', 'below', 'below', 'below']);

      act(() => {
        fireEvent.wheel(window, { deltaY: 120 });
      });
      expect(bg?.getAttribute('data-slide')).toBe('1');
      expect(sections.map((el) => el.getAttribute('data-state'))).toEqual(['above', 'active', 'below', 'below']);

      act(() => {
        vi.advanceTimersByTime(600);
        fireEvent.keyDown(window, { key: 'ArrowDown' });
      });
      expect(bg?.getAttribute('data-slide')).toBe('2');
      expect(sections.map((el) => el.getAttribute('data-state'))).toEqual(['above', 'above', 'active', 'below']);

      act(() => {
        vi.advanceTimersByTime(600);
        fireEvent.keyDown(window, { key: 'ArrowUp' });
      });
      expect(bg?.getAttribute('data-slide')).toBe('1');
      expect(sections.map((el) => el.getAttribute('data-state'))).toEqual(['above', 'active', 'below', 'below']);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows a themed 404 error page for unknown routes and catches runtime errors with ErrorBoundary', () => {
    window.history.pushState({}, '', '/missing-route-check');
    render(<App />);
    expect(screen.getByText(/We couldn't find that page/i)).toBeTruthy();
    expect(screen.getByRole('img', { name: 'BriefReady' }).tagName.toLowerCase()).toBe('svg');

    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Crash = () => {
      throw new Error('Synthetic render failure');
    };
    try {
      render(
        <MemoryRouter>
          <ErrorBoundary>
            <Crash />
          </ErrorBoundary>
        </MemoryRouter>,
      );
      expect(screen.getByText('An unexpected error occurred.')).toBeTruthy();
      expect(screen.getByText('Synthetic render failure')).toBeTruthy();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
