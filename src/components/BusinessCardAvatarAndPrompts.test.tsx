// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { ToastProvider } from '../lib/toast';
import { BusinessCard } from './BusinessCard';

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('BusinessCard avatar photo & custom prompts', () => {
  afterEach(() => {
    cleanup();
  });

  it('omits the default BriefReady tagline and renders uploaded photo and custom prompts', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <BusinessCard
            user={{
              name: 'Maya Lin',
              email: 'maya@studio.dev',
              avatarPhoto: SAMPLE_PNG_DATA_URL,
              cardPrompts: ['Design systems lead', 'Ask about sprint availability', 'Replies within 24h'],
            }}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText(/Less guessing\. Better beginnings\./i)).toBeNull();
    expect(screen.getByText('Design systems lead')).toBeTruthy();
    expect(screen.getByText('Ask about sprint availability')).toBeTruthy();
    expect(screen.getByText('Replies within 24h')).toBeTruthy();

    const avatarImg = screen.getByAltText('Maya Lin avatar') as HTMLImageElement;
    expect(avatarImg.src).toBe(SAMPLE_PNG_DATA_URL);
  });

  it('falls back cleanly to silhouette when no photo is provided and stays clean without custom prompts', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <BusinessCard
            user={{
              name: 'Sam Rivera',
              email: 'sam@studio.dev',
            }}
          />
        </ToastProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText(/Less guessing\. Better beginnings\./i)).toBeNull();
    expect(screen.queryByAltText('Sam Rivera avatar')).toBeNull();
    expect(screen.getByRole('img', { name: 'Sam Rivera profile' })).toBeTruthy();
  });
});
