// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DropdownSelect, type DropdownOption } from './DropdownSelect';

const OPTIONS: DropdownOption[] = [
  { value: 'brief', label: 'Project Brief', description: 'Baseline scope & requirements', badge: 'v1.0' },
  { value: 'quotation', label: 'Quotation', description: 'Commercial estimate' },
  { value: 'scope_change', label: 'Scope Change', description: 'Post-approval amendment' },
];

describe('DropdownSelect', () => {
  afterEach(() => {
    cleanup();
  });

  it('opens listbox, supports keyboard navigation, and selects an option', () => {
    const onChange = vi.fn();
    render(
      <DropdownSelect
        ariaLabel="Document type"
        value="brief"
        options={OPTIONS}
        onChange={onChange}
      />,
    );

    const trigger = screen.getByRole('button', { name: 'Document type' });
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.textContent).toContain('Project Brief');

    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');

    const listbox = screen.getByRole('listbox', { name: 'Document type' });
    expect(listbox).toBeTruthy();

    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    fireEvent.keyDown(trigger, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('quotation');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('renders search filter for long option lists and filters dynamically', () => {
    const onChange = vi.fn();
    const longOptions: DropdownOption[] = Array.from({ length: 10 }, (_, idx) => ({
      value: `opt-${idx + 1}`,
      label: idx === 7 ? 'Special Target Option' : `Option Item ${idx + 1}`,
    }));

    render(
      <DropdownSelect
        ariaLabel="Many options"
        value="opt-1"
        options={longOptions}
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Many options' }));
    const searchInput = screen.getByLabelText('Filter options…');
    fireEvent.change(searchInput, { target: { value: 'Special' } });

    const renderedOptions = screen.getAllByRole('option');
    expect(renderedOptions).toHaveLength(1);
    expect(renderedOptions[0]?.textContent).toContain('Special Target Option');

    fireEvent.click(renderedOptions[0]!);
    expect(onChange).toHaveBeenCalledWith('opt-8');
  });

  it('does not open when disabled and closes on Escape', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <DropdownSelect
        ariaLabel="Disabled select"
        value="brief"
        options={OPTIONS}
        onChange={onChange}
        disabled
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Disabled select' }));
    expect(screen.queryByRole('listbox')).toBeNull();

    rerender(
      <DropdownSelect
        ariaLabel="Disabled select"
        value="brief"
        options={OPTIONS}
        onChange={onChange}
        disabled={false}
      />,
    );

    const btn = screen.getByRole('button', { name: 'Disabled select' });
    fireEvent.click(btn);
    expect(screen.getByRole('listbox')).toBeTruthy();
    fireEvent.keyDown(btn, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});
