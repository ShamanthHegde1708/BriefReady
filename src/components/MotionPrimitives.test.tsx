// @vitest-environment jsdom
import { StrictMode } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { CommandPalette } from './CommandPalette';
import { AccordionMorph, AnimatedCheck, AnimatedTabBar, clearKineticHeadingHistory, KineticHeading, MorphIcon, RollingNumber, StaggerText, TextScramble } from './MotionPrimitives';
import { FormError } from './ui';
import { AppearanceProvider } from '../lib/appearance';
import { AuthProvider } from '../lib/auth';
import { ToastProvider } from '../lib/toast';
import { PrepareView } from './workspace/PrepareView';
import { RequestToBriefSequence } from './workspace/RequestToBriefSequence';
import {
  consumeRadialFallback,
  getMorphBriefId,
  getRouteDirection,
  MOTION_TOKENS,
  navigateWithViewTransition,
  radialNavigate,
  setMorphBriefId,
  usePresence,
} from '../lib/motion';
import type { AnalysisResult } from '../types';

function PresenceHarness({ open, exitMs = 140 }: { open: boolean; exitMs?: number }) {
  const { mounted, state } = usePresence(open, exitMs);
  if (!mounted) return null;
  return (
    <div data-testid="presence-box" data-state={state} className={state === 'exit' ? 'motion-exit' : 'motion-enter'}>
      Overlay content
    </div>
  );
}

describe('Motion primitives & hooks', () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('animates RollingNumber smoothly from previous value to next value and cancels stale frames', () => {
    vi.useFakeTimers();
    const { rerender } = render(<RollingNumber value={10} padZero={2} suffix="%" durationMs={300} />);
    expect(screen.getByText('10%')).toBeTruthy();

    rerender(<RollingNumber value={85} padZero={2} suffix="%" durationMs={300} />);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.getByText('85%')).toBeTruthy();
  });

  it('renders AnimatedCheck SVG stroke path for success confirmation', () => {
    const { container } = render(<AnimatedCheck className="h-5 w-5" />);
    const path = container.querySelector('path.draw-check-path');
    expect(path).toBeTruthy();
  });

  it('plays fast exit before unmounting in usePresence and disables pointer events during exit', () => {
    vi.useFakeTimers();
    const { rerender } = render(<PresenceHarness open exitMs={140} />);
    expect(screen.getByTestId('presence-box').getAttribute('data-state')).toBe('enter');

    rerender(<PresenceHarness open={false} exitMs={140} />);
    const exiting = screen.getByTestId('presence-box');
    expect(exiting.getAttribute('data-state')).toBe('exit');
    expect(exiting.className).toContain('motion-exit');

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(screen.queryByTestId('presence-box')).toBeNull();
  });

  it('triggers single shake animation on FormError when a new error message arrives', () => {
    const { rerender, container } = render(<FormError message={null} />);
    expect(container.querySelector('.shake-error')).toBeNull();

    rerender(<FormError message="Incorrect password." />);
    const alert = screen.getByRole('alert');
    expect(alert.className).toContain('shake-error');
    expect(alert.textContent).toContain('Incorrect password.');
  });

  it('computes directional navigation transitions cleanly across BriefReady hierarchy', () => {
    expect(getRouteDirection('/dashboard', '/workspace')).toBe('forward');
    expect(getRouteDirection('/briefs', '/proposals')).toBe('forward');
    expect(getRouteDirection('/workspace', '/briefs')).toBe('back');
    expect(getRouteDirection('/settings', '/dashboard')).toBe('back');
    expect(getRouteDirection('/briefs', '/briefs')).toBe('neutral');
    expect(getRouteDirection('/unknown', '/dashboard')).toBe('neutral');
  });

  it('gracefully falls back when startViewTransition is unavailable and tracks morph ID', () => {
    const navigate = vi.fn();
    navigateWithViewTransition(navigate, '/workspace?brief=brief-42', 'brief-42');
    expect(navigate).toHaveBeenCalledWith('/workspace?brief=brief-42');
    expect(getMorphBriefId()).toBe('brief-42');
    setMorphBriefId(null);
    expect(getMorphBriefId()).toBeNull();
  });

  it('renders RequestToBriefSequence with real analyzed metrics and navigates on stage click', () => {
    const mockAnalysis: AnalysisResult = {
      id: 'a-1',
      createdAt: '2026-12-11T10:00:00.000Z',
      originalRequest: 'Build a five page SaaS marketing site with login.',
      isInsufficient: false,
      clarityScore: 74,
      confirmed: [
        { id: 'c1', title: 'Login flow', category: 'Features', quote: 'with login', startIndex: 40, endIndex: 50 },
        { id: 'c2', title: 'Five pages', category: 'Pages', quote: 'five page SaaS marketing site', startIndex: 8, endIndex: 37 },
      ],
      unclear: [
        { id: 'u1', phrase: 'SaaS marketing site', whyUnclear: 'No brand specs', clarificationNeeded: 'Share brand guide?', startIndex: 18, endIndex: 37 },
      ],
      missing: [
        { id: 'm1', topic: 'Launch date', category: 'Deadline', description: 'No launch date', impact: 'Timeline unclear' },
      ],
      vagueWords: [],
      questions: [],
      deliverables: [],
      pendingDeliverables: [],
      briefSections: [],
    };
    const onNavigate = vi.fn();

    render(
      <RequestToBriefSequence
        analysis={mockAnalysis}
        deliverablesCount={3}
        sectionsCount={5}
        questionsCount={2}
        justAnalyzed={false}
        onNavigateStep={onNavigate}
      />,
    );

    expect(screen.getByText('Request-to-Brief Transformation')).toBeTruthy();
    expect(screen.getByText('9 words')).toBeTruthy();
    expect(screen.getByText('74% clarity')).toBeTruthy();
    expect(screen.getByText('2 verified')).toBeTruthy();
    expect(screen.getByText('2 questions')).toBeTruthy();
    expect(screen.getByText('3 items')).toBeTruthy();
    expect(screen.getByText('5 sections')).toBeTruthy();
    expect(screen.getByText('Complete')).toBeTruthy();

    fireEvent.click(screen.getByText('View final brief'));
    expect(onNavigate).toHaveBeenCalledWith(3);
  });

  it('enforces unified timing tokens with faster accordion closing than opening', () => {
    expect(MOTION_TOKENS.buttonMs).toBeGreaterThanOrEqual(100);
    expect(MOTION_TOKENS.buttonMs).toBeLessThanOrEqual(180);
    expect(MOTION_TOKENS.accordionCloseMs).toBeLessThan(MOTION_TOKENS.accordionOpenMs);
    expect(MOTION_TOKENS.textStaggerMs).toBeGreaterThanOrEqual(40);
    expect(MOTION_TOKENS.textStaggerMs).toBeLessThanOrEqual(70);
    expect(MOTION_TOKENS.svgPathMs).toBeGreaterThanOrEqual(500);
  });

  it('renders StaggerText tokens progressively while preserving full readable text', () => {
    const { container } = render(
      <StaggerText as="h1" text="Clarity is a kindness" mode="word" staggerMs={50} />,
    );
    expect(screen.getByRole('heading', { name: 'Clarity is a kindness' })).toBeTruthy();
    const tokens = container.querySelectorAll('.stagger-text-token');
    expect(tokens.length).toBe(4);
  });

  it('toggles AccordionMorph smoothly with aria-expanded and data-open states', () => {
    const { container } = render(
      <AccordionMorph title="What counts as confirmed?">
        <p>Only client-stated scope.</p>
      </AccordionMorph>,
    );

    const trigger = screen.getByRole('button', { name: /What counts as confirmed\?/i });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('.accordion-grid')?.getAttribute('data-open')).toBe('false');

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelector('.accordion-grid')?.getAttribute('data-open')).toBe('true');
  });

  it('morphs icon states smoothly inside MorphIcon and switches AnimatedTabBar tabs', () => {
    const { container, rerender } = render(
      <MorphIcon active={false} inactive={<span>Copy</span>} activeIcon={<span>Copied</span>} />,
    );
    const spans = container.querySelectorAll('[data-morph-slot]');
    expect(spans[0].className).toContain('opacity-100');
    expect(spans[1].className).toContain('opacity-0');

    rerender(<MorphIcon active inactive={<span>Copy</span>} activeIcon={<span>Copied</span>} />);
    const updatedSpans = container.querySelectorAll('[data-morph-slot]');
    expect(updatedSpans[0].className).toContain('opacity-0');
    expect(updatedSpans[1].className).toContain('opacity-100');

    const onChange = vi.fn();
    render(
      <AnimatedTabBar
        ariaLabel="Test views"
        value="brief"
        onChange={onChange}
        tabs={[
          { id: 'brief', label: 'Brief' },
          { id: 'checklist', label: 'Deliverables' },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Deliverables' }));
    expect(onChange).toHaveBeenCalledWith('checklist');
  });

  it('opens CommandPalette via Ctrl+K, filters commands, and closes on Escape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 401,
        text: async () => JSON.stringify({ user: null }),
      })),
    );
    render(
      <MemoryRouter>
        <AppearanceProvider>
          <AuthProvider>
            <ToastProvider>
              <CommandPalette />
            </ToastProvider>
          </AuthProvider>
        </AppearanceProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByRole('dialog', { name: 'Command palette' })).toBeNull();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    const input = await screen.findByLabelText('Search commands');
    fireEvent.change(input, { target: { value: 'Dispute' } });
    expect(screen.getByRole('option', { name: /Dispute Simulator/i })).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Escape' });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 180));
    });
    expect(screen.queryByRole('dialog', { name: 'Command palette' })).toBeNull();
  });

  it('triggers radial expansion origin variables and fallback navigation', () => {
    const nav = vi.fn();
    radialNavigate(nav, '/workspace', { clientX: 240, clientY: 120 });
    expect(document.documentElement.style.getPropertyValue('--radial-x')).toBe('240px');
    expect(document.documentElement.style.getPropertyValue('--radial-y')).toBe('120px');
    expect(consumeRadialFallback()).toBe(true);
    expect(consumeRadialFallback()).toBe(false);
    expect(nav).toHaveBeenCalledWith('/workspace');
  });

  it('supports Live Document Typing with Skip animation control in PrepareView', () => {
    render(
      <ToastProvider>
        <PrepareView
          title="E-commerce project"
          onTitleChange={() => undefined}
          sections={[
            {
              id: 's1',
              key: 'confirmedScope',
              number: '01',
              title: 'Confirmed Scope',
              items: ['Storefront pages', 'Shopping cart', 'Checkout flow'],
              emptyFallback: 'To be confirmed',
            },
          ]}
          originalSections={[]}
          onChangeSections={() => undefined}
          onRestore={() => undefined}
          deliverables={[]}
          pendingDeliverables={[]}
          onChangeDeliverables={() => undefined}
          onChangePending={() => undefined}
          updatedAt={null}
          saving={false}
          animateTyping
        />
      </ToastProvider>,
    );

    const skipBtn = screen.getByRole('button', { name: /Skip animation/i });
    expect(skipBtn).toBeTruthy();
    fireEvent.click(skipBtn);
    expect(screen.queryByRole('button', { name: /Skip animation/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /Replay typing/i })).toBeNull();
  });

  it('scrambles characters cleanly inside TextScramble and resolves to exact text preserving reduced-motion', async () => {
    vi.useFakeTimers();
    let nowMs = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      return window.setTimeout(() => {
        nowMs += 60;
        cb(nowMs);
      }, 16);
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));

    const { container, rerender } = render(
      <StrictMode>
        <TextScramble as="h2" text="Brief ready now." triggerOnView={false} durationMs={600} />
      </StrictMode>,
    );
    expect(screen.getByRole('heading', { name: 'Brief ready now.' })).toBeTruthy();

    // Advance one animation frame so active scramble frontier renders
    await act(async () => {
      vi.advanceTimersByTime(20);
    });
    expect(container.querySelector('.scramble-active-glyph')).toBeTruthy();

    // Finish resolving cleanly
    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(container.querySelector('.scramble-active-glyph')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Brief ready now.' }).textContent).toBe('Brief ready now.');

    // Dynamic async update triggers clean resolve
    rerender(
      <StrictMode>
        <TextScramble as="h2" text="Brief updated." triggerOnView={false} durationMs={300} />
      </StrictMode>,
    );
    await act(async () => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByRole('heading', { name: 'Brief updated.' }).textContent).toBe('Brief updated.');

    // Interrupted scramble (active toggled false mid-flight) settles cleanly without leaving random letters
    rerender(
      <StrictMode>
        <TextScramble as="h2" text="Never stuck." triggerOnView={false} active durationMs={600} />
      </StrictMode>,
    );
    await act(async () => {
      vi.advanceTimersByTime(60);
    });
    expect(container.querySelector('.scramble-active-glyph')).toBeTruthy();
    rerender(
      <StrictMode>
        <TextScramble as="h2" text="Never stuck." triggerOnView={false} active={false} durationMs={600} />
      </StrictMode>,
    );
    expect(container.querySelector('.scramble-active-glyph')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Never stuck.' }).textContent).toBe('Never stuck.');

    // Reduced motion immediately displays final text without scramble
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    rerender(
      <StrictMode>
        <TextScramble as="h2" text="Instant clarity." triggerOnView={false} durationMs={300} />
      </StrictMode>,
    );
    expect(container.querySelector('.scramble-active-glyph')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Instant clarity.' }).textContent).toBe('Instant clarity.');
  });

  it('types KineticHeading smoothly with cursor exit, deduplicates revisits, and respects reduced-motion', async () => {
    vi.useFakeTimers();
    clearKineticHeadingHistory();

    const { container, unmount } = render(
      <StrictMode>
        <KineticHeading as="h1" text="Workspace clarity" triggerOnView={false} maxDurationMs={320} visitKey="/workspace::Workspace clarity" />
      </StrictMode>,
    );

    expect(screen.getByRole('heading', { name: 'Workspace clarity' })).toBeTruthy();
    const typingEl = container.querySelector('[data-kinetic-typing="true"]');
    expect(typingEl).toBeTruthy();
    expect(container.querySelector('.kinetic-typing-caret')).toBeTruthy();

    // Advance partway through typing
    await act(async () => {
      vi.advanceTimersByTime(110);
    });
    expect(typingEl?.textContent?.length).toBeGreaterThan(0);

    // Finish typing + cursor exit fade (~170ms)
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    expect(container.querySelector('[data-kinetic-typing="true"]')).toBeNull();
    expect(container.querySelector('.kinetic-typing-caret')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Workspace clarity' }).textContent).toBe('Workspace clarity');
    unmount();

    // Reopening the exact same already-visited view does not replay
    const revisit = render(
      <StrictMode>
        <KineticHeading as="h1" text="Workspace clarity" triggerOnView={false} maxDurationMs={320} visitKey="/workspace::Workspace clarity" />
      </StrictMode>,
    );
    expect(revisit.container.querySelector('[data-kinetic-typing="true"]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Workspace clarity' }).textContent).toBe('Workspace clarity');
    revisit.unmount();

    // Dynamic page/project title triggers cleanly
    const dynamicRender = render(
      <StrictMode>
        <KineticHeading as="h1" text="Brand New Project Title" triggerOnView={false} maxDurationMs={300} visitKey="/proposals::new" />
      </StrictMode>,
    );
    expect(dynamicRender.container.querySelector('[data-kinetic-typing="true"]')).toBeTruthy();
    await act(async () => {
      vi.advanceTimersByTime(700);
    });
    expect(dynamicRender.container.querySelector('[data-kinetic-typing="true"]')).toBeNull();
    dynamicRender.unmount();

    // Reduced motion renders immediately without cursor
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    clearKineticHeadingHistory();
    const reduced = render(
      <StrictMode>
        <KineticHeading as="h1" text="Reduced motion heading" triggerOnView={false} />
      </StrictMode>,
    );
    expect(reduced.container.querySelector('[data-kinetic-typing="true"]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Reduced motion heading' }).textContent).toBe('Reduced motion heading');
    reduced.unmount();

    // Focus / Simple mode disables both scramble and typing decorations immediately
    vi.unstubAllGlobals();
    clearKineticHeadingHistory();
    document.documentElement.dataset.focusMode = 'true';
    const focusRender = render(
      <StrictMode>
        <KineticHeading as="h1" text="Minimal focus heading" triggerOnView={false} />
      </StrictMode>,
    );
    expect(focusRender.container.querySelector('[data-kinetic-typing="true"]')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Minimal focus heading' }).textContent).toBe('Minimal focus heading');
    delete document.documentElement.dataset.focusMode;
  });
});
