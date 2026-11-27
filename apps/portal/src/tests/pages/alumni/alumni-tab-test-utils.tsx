import type { Mock } from 'vitest';
import { expect } from 'vitest';
import { render, screen, fireEvent, within, type RenderResult } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { AlumniDirectory, type AlumnusRecord } from '@/pages/alumni/AlumniTabContent';
import { ALUMNI_ID, routeGets, staffRecord } from './consent/alumni-consent-test-utils';

// Shaped like a row that has been through lib/api/alumni-mapper: occupation /
// company / location / degree are DERIVED (they are not columns), and the only
// real consent flag is is_contactable. No is_willing_to_mentor / bio — those
// columns do not exist.
export const sampleAlumnus: AlumnusRecord = {
  id: 'a1',
  full_name: 'John Doe',
  graduation_year: 2020,
  degree_earned: 'BSc Engineering',
  current_occupation: 'Engineer',
  current_company: 'Acme',
  current_location: 'Nairobi, KE',
  is_contactable: true,
  linkedin_url: 'https://linkedin.com/in/test',
  students: { first_name: 'John', last_name: 'Doe' },
};

const CONTACT_EMAIL = 'amina.private@example.com';
const CONTACT_PHONE = '+254700123456';

/**
 * Opens the read-only consent record from the directory card, with the staff
 * record GET answering `record`. The server body carries verified contact
 * values on purpose: nothing the server sends may surface them.
 */
export async function openConsentFromDirectory(
  consentMocks: { get: Mock },
  record: Record<string, unknown>,
): Promise<{ dialog: HTMLElement; view: RenderResult }> {
  consentMocks.get.mockReset();
  consentMocks.get.mockImplementation(routeGets({ record: { data: staffRecord(record) } }));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const alumnus = {
    ...sampleAlumnus,
    id: ALUMNI_ID,
    full_name: 'Amina Okafor',
    linkedin_url: null,
    email: CONTACT_EMAIL,
    phone: CONTACT_PHONE,
  } as AlumnusRecord;
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <AlumniDirectory alumni={[alumnus]} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  // The card itself never prints a contact value.
  expect(view.container.textContent).not.toContain(CONTACT_EMAIL);
  expect(view.container.textContent).not.toContain(CONTACT_PHONE);
  fireEvent.click(screen.getByRole('button', { name: 'Consent and visibility for Amina Okafor' }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByTestId('field-CONTACT');
  return { dialog, view };
}

export const contactValues = {
  email: CONTACT_EMAIL,
  phone: CONTACT_PHONE,
  contacts: [
    { kind: 'EMAIL', value: CONTACT_EMAIL, verified: true },
    { kind: 'PHONE', value: CONTACT_PHONE, verified: true },
  ],
};

export function expectNoContactValues(root: HTMLElement) {
  expect(root.textContent).not.toContain(CONTACT_EMAIL);
  expect(root.textContent).not.toContain(CONTACT_PHONE);
  expect(root.querySelector('a[href^="mailto:"]')).toBeNull();
  expect(root.querySelector('a[href^="tel:"]')).toBeNull();
}

