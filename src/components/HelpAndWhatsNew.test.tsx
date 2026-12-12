// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from '../lib/auth';
import { AppearanceProvider } from '../lib/appearance';
import { CURRENT_VERSION } from '../data/releases';
import { WhatsNew } from '../pages/WhatsNew';
import { HelpGuideModal, openHelpGuide } from './HelpGuideModal';

describe('HelpGuideModal & WhatsNew', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens HelpGuideModal on requested tab and switches to 16-digit App Password guide', () => {
    render(
      <MemoryRouter>
        <AppearanceProvider>
          <AuthProvider>
            <HelpGuideModal />
          </AuthProvider>
        </AppearanceProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText('BriefReady Help & Quick Guide')).toBeNull();

    fireEvent(window, new CustomEvent('briefready:open-help', { detail: 'login' }));
    expect(screen.getByText('BriefReady Help & Quick Guide')).toBeTruthy();
    expect(screen.getByText('How to register and sign in')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /16-digit App Password/i }));
    expect(screen.getByText('Why Google asks for a 16-character App Password')).toBeTruthy();
    expect(screen.getByText(/Step 1 — Turn ON 2-Step Verification/)).toBeTruthy();
  });

  it('exports openHelpGuide helper', () => {
    expect(typeof openHelpGuide).toBe('function');
  });

  it('renders WhatsNew with current version and Promised Additions filter', () => {
    render(
      <MemoryRouter>
        <AppearanceProvider>
          <WhatsNew />
        </AppearanceProvider>
      </MemoryRouter>,
    );

    expect(screen.getAllByText(CURRENT_VERSION).length).toBeGreaterThan(0);
    expect(screen.getByText('Digital Sign-off and Agreement System')).toBeTruthy();
    expect(screen.getByText('Automatic Project Timeline & Calendar Integration')).toBeTruthy();
    expect(screen.getByText('Automated Follow-up Reminders')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Promised additions' }));
    expect(screen.getByText('Digital Sign-off and Agreement System')).toBeTruthy();
    expect(screen.queryByText('Global Command Palette (Ctrl+K / Cmd+K)')).toBeNull();
  });
});
