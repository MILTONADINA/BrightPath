/**
 * Feature 40 FR-016 (BP-UX-PLAIN-CONTENT-001): single-part names, free-form
 * addresses and configurable labels stay valid; error copy avoids blame.
 */
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { isBlameFree } from '@/lib/ux/ux-contracts';
import { AddressLinesField, PersonNameFields } from '@/components/ux/PersonNameFields';
import { hasOneNamePart, namePartsForWire, normaliseAddressLines } from '@/components/ux/ux-person-name';
import { UX_FORM_COPY, UX_NEXT_ACTION_COPY } from '@/components/ux/ux-form-errors';
import { UX_NO_REFERENCE_COPY } from '@/components/ux/ProviderOutcomePanel';

function allStrings(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (v && typeof v === 'object') return Object.values(v).flatMap(allStrings);
  return [];
}

describe('FR-016 names, addresses and plain copy', () => {
  it('one name part is enough, in either box; whitespace is not a name', () => {
    expect(hasOneNamePart('Tesfaye', '')).toBe(true);
    expect(hasOneNamePart('', 'Okafor')).toBe(true);
    expect(hasOneNamePart('  ', ' ')).toBe(false);
    expect(namePartsForWire(' Tesfaye ', '')).toEqual({ first_name: 'Tesfaye', last_name: '' });
  });

  it('keeps free-form address lines as written, with no postcode assumption', () => {
    expect(normaliseAddressLines('Plot 12, behind the market\n\n  Kawempe Division \nKampala')).toBe(
      'Plot 12, behind the market\nKawempe Division\nKampala',
    );
    render(<AddressLinesField value="" onChange={vi.fn()} />);
    expect(screen.getByLabelText(/Address .*\(optional\)/)).toHaveAttribute('autocomplete', 'street-address');
    expect(screen.queryByLabelText(/post ?code|zip/i)).toBeNull();
  });

  it('labels are configurable and the family name is marked optional in text', () => {
    render(
      <PersonNameFields
        given=""
        family=""
        onGivenChange={vi.fn()}
        onFamilyChange={vi.fn()}
        labels={{ given: 'Names', family: 'Clan or family name', hint: 'One name is enough.' }}
      />,
    );
    expect(screen.getByLabelText('Names')).toBeInTheDocument();
    expect(screen.getByLabelText('Clan or family name (optional)')).toBeInTheDocument();
    expect(screen.getByText('One name is enough.')).toBeInTheDocument();
  });

  it('every form, recovery and outcome string is blame-free', () => {
    const copy = [...allStrings(UX_FORM_COPY), ...allStrings(UX_NEXT_ACTION_COPY), UX_NO_REFERENCE_COPY];
    expect(copy.length).toBeGreaterThan(10);
    for (const line of copy) expect(isBlameFree(line), line).toBe(true);
  });
});
