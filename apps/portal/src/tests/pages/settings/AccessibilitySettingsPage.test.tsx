import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { EvidenceViewState } from '@/hooks/cohort-profiles/useProfileEvidenceCells';
import type { CohortErrorKind } from '@/hooks/cohort-profiles/cohort-profiles-api';
import type { UiAccessibilityPreferences } from '@/hooks/useAccessibility';

const st = vi.hoisted(() => ({
  evidence: {
    state: 'ready' as EvidenceViewState,
    errorKind: null as CohortErrorKind | null,
    refetch: vi.fn(),
    profile: { profile_key: 'ke-pilot', version: 3 } as { profile_key: string; version: number } | null,
    evidenced: new Set<string>(),
    isEvidenced: (dimension: string, subject: string) => st.evidenced.has(`${dimension}:${subject}`),
  },
  evidenced: new Set<string>(),
  a11y: {
    preferences: {} as Partial<UiAccessibilityPreferences>,
    isLoading: false,
    isUpdating: false,
    error: null as unknown,
    updatePreference: vi.fn<(p: Partial<UiAccessibilityPreferences>) => void>(),
  },
}));

vi.mock('@/hooks/cohort-profiles/useProfileEvidenceCells', () => ({
  useProfileEvidenceCells: () => st.evidence,
}));
vi.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => st.a11y,
}));

import AccessibilitySettingsPage from '@/pages/settings/AccessibilitySettingsPage';

const renderPage = () => render(<MemoryRouter><AccessibilitySettingsPage /></MemoryRouter>);

beforeEach(() => {
  st.evidence.state = 'ready';
  st.evidence.errorKind = null;
  st.evidence.refetch.mockReset();
  st.evidence.profile = { profile_key: 'ke-pilot', version: 3 };
  st.evidenced = new Set(['accessibility:large_text', 'accessibility:reduce_motion']);
  st.a11y.preferences = { large_text: true, reduce_motion: false, high_contrast: true };
  st.a11y.isLoading = false;
  st.a11y.isUpdating = false;
  st.a11y.error = null;
  st.a11y.updatePreference.mockReset();
});

describe('AccessibilitySettingsPage', () => {
  it('renders only the evidenced preferences as labelled switches reflecting the saved values', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Accessibility settings' })).toBeInTheDocument();
    expect(screen.getByText('Release profile ke-pilot, version 3.')).toBeInTheDocument();
    const section = screen.getByRole('region', { name: 'Preferences' });
    const switches = within(section).getAllByRole('switch');
    expect(switches).toHaveLength(2);
    expect(within(section).getByRole('switch', { name: 'Large text' })).toBeChecked();
    expect(within(section).getByRole('switch', { name: 'Reduce motion' })).not.toBeChecked();
    // high_contrast is saved but not evidenced: absent, not shown disabled
    expect(screen.queryByRole('switch', { name: 'High contrast' })).toBeNull();
  });

  it("shows each option's description in the same list item as its switch", () => {
    renderPage();
    // NOTE: the page passes aria-describedby via Switch inputProps, which MUI v7 does not
    // forward to the input, so the description is not programmatically associated (reported).
    for (const [name, description] of [
      ['Large text', 'Increase text size for readability'],
      ['Reduce motion', 'Reduce animations and motion'],
    ]) {
      const item = screen.getByRole('switch', { name }).closest('li');
      if (!(item instanceof HTMLElement)) throw new Error(`no list item for ${name}`);
      expect(within(item).getByText(description)).toHaveAttribute('id', expect.stringMatching(/^a11y-.+-description$/));
    }
  });

  it('toggling a switch saves exactly that one preference with its new value', () => {
    renderPage();
    fireEvent.click(screen.getByRole('switch', { name: 'Reduce motion' }));
    expect(st.a11y.updatePreference).toHaveBeenCalledTimes(1);
    expect(st.a11y.updatePreference).toHaveBeenCalledWith({ reduce_motion: true });
    fireEvent.click(screen.getByRole('switch', { name: 'Large text' }));
    expect(st.a11y.updatePreference).toHaveBeenLastCalledWith({ large_text: false });
  });

  it('disables every switch while an update is in flight', () => {
    st.a11y.isUpdating = true;
    renderPage();
    for (const s of screen.getAllByRole('switch')) expect(s).toBeDisabled();
  });

  it('says no preference is available when the profile evidences none (deny by default)', () => {
    st.evidenced = new Set();
    renderPage();
    expect(screen.getByText('No accessibility preference is available yet')).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('shows the evidence loading status and no switches while the profile loads', () => {
    st.evidence.state = 'loading';
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading accessibility evidence');
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('offline: shows only the offline notice, nothing cached', () => {
    st.evidence.state = 'offline';
    renderPage();
    const notes = screen.getAllByRole('note');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toHaveTextContent('You are offline. This view is online-only');
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('an evidence error shows a retryable failure that refetches the profile', () => {
    st.evidence.state = 'error';
    st.evidence.errorKind = 'unavailable';
    renderPage();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Temporarily unavailable');
    fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(st.evidence.refetch).toHaveBeenCalledTimes(1);
  });

  it('shows the preferences loading status while saved preferences load', () => {
    st.a11y.isLoading = true;
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Loading your accessibility preferences');
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('a 403 on the preferences read is shown as access denied, not as defaults', () => {
    st.a11y.error = { response: { status: 403 } };
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
