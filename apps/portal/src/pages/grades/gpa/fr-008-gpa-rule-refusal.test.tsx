/**
 * FR-008 (BP-BLUEPRINT-0582-001): a missing rule element never silently
 * includes or excludes a result. The editor preselects nothing, names each
 * missing element, offers no activation while any is missing, and shows the
 * backend refusal naming the missing element.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { apiError, renderWithClient } from '../scale/feature90TestUtils';
import { elementsFromServerMessage, refusalMessage } from './gpaRuleTreatments';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));

import { GpaRuleEditor } from './GpaRuleEditor';

describe('FR-008 GPA rule refusal', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('names a single missing element exactly as the spec states', () => {
    expect(refusalMessage(['repeats'])).toBe('GPA cannot be calculated: repeat treatment is not defined');
    expect(refusalMessage(['repeats', 'rounding'])).toBe('GPA cannot be calculated: repeat treatment and rounding are not defined');
    expect(refusalMessage([])).toBeNull();
  });

  it('reads the missing elements out of the coded backend refusal', () => {
    expect(elementsFromServerMessage('GPA.RULE.INCOMPLETE: missing repeats, amnesty')).toEqual(['repeats', 'amnesty']);
    expect(elementsFromServerMessage('GPA.RULE.INVALID_VALUE: transfer')).toEqual(['transfer']);
    expect(elementsFromServerMessage('something else')).toEqual([]);
  });

  it('preselects nothing and offers no activation while elements are missing', async () => {
    get.mockRejectedValue(apiError(422, 'GPA.RULE.MISSING', 'GPA.RULE.MISSING: no GPA rule version is in force'));
    renderWithClient(<GpaRuleEditor />);
    expect(await screen.findByText(/No GPA rule configured yet/)).toBeTruthy();
    expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(0);
    expect(screen.getAllByText('Required: choose a treatment')).toHaveLength(11);
    expect((screen.getByRole('button', { name: 'Activate GPA rule version' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/^GPA cannot be calculated: publication states included, period scope/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  it('shows a stored incomplete rule as refused, naming the missing element', async () => {
    get.mockRejectedValue(apiError(422, 'GPA.RULE.INCOMPLETE', 'GPA.RULE.INCOMPLETE: missing repeats'));
    renderWithClient(<GpaRuleEditor />);
    expect(await screen.findByText('Rule in force is incomplete')).toBeTruthy();
    expect(screen.getByText('GPA cannot be calculated: repeat treatment is not defined')).toBeTruthy();
  });

  it('shows the backend refusal when activation is refused for a missing element', async () => {
    get.mockRejectedValue(apiError(422, 'GPA.RULE.MISSING', 'none'));
    post.mockRejectedValue(apiError(422, 'GPA.RULE.INCOMPLETE', 'GPA.RULE.INCOMPLETE: missing repeats'));
    renderWithClient(<GpaRuleEditor />);
    await screen.findByText(/No GPA rule configured yet/);
    for (const group of screen.getAllByRole('radiogroup')) {
      fireEvent.click(group.querySelector('input[type="radio"]') as HTMLInputElement);
    }
    const button = screen.getByRole('button', { name: 'Activate GPA rule version' }) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);
    expect(await screen.findByText('Refused')).toBeTruthy();
    expect(screen.getAllByText('GPA cannot be calculated: repeat treatment is not defined').length).toBeGreaterThan(0);
  });
});
