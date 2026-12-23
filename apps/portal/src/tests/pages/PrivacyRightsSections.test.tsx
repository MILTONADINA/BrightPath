import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import {
  PrivacyChildrenSection,
  PrivacyAfricanComplianceSection,
  PrivacyRetentionSection,
  PrivacyYourRightsSection,
  PrivacyCookiesSection,
} from '@/pages/PrivacyRightsSections';

const items = () => screen.getAllByRole('listitem').map((li) => li.textContent);

describe('Privacy rights sections', () => {
  it('section 5 states parental-consent safeguards including the no-advertising commitment', () => {
    render(<PrivacyChildrenSection />);
    expect(screen.getByRole('heading', { level: 2, name: "5. Children's Data and Parental Consent" })).toBeInTheDocument();
    expect(items()).toHaveLength(6);
    expect(items()).toContain('Student data is used solely for educational management purposes and is never used for advertising or profiling');
  });

  it('section 6 names POPIA, NDPR/NDPA, the Kenya DPA and the Malabo Convention with their obligations', () => {
    render(<PrivacyAfricanComplianceSection />);
    expect(screen.getByRole('heading', { level: 2, name: '6. African Data Protection Compliance' })).toBeInTheDocument();
    expect(screen.getByText('South Africa -- Protection of Personal Information Act (POPIA)')).toBeInTheDocument();
    expect(screen.getByText(/Nigeria Data Protection Act \(NDPA\)/)).toBeInTheDocument();
    expect(screen.getByText('Kenya -- Data Protection Act, 2019')).toBeInTheDocument();
    expect(screen.getByText(/Malabo Convention\)$/)).toBeInTheDocument();
    expect(screen.getAllByRole('list')).toHaveLength(4);
    expect(items()).toContain('We act as a Data Processor under the Kenya DPA');
  });

  it('section 7 lists the retention periods (90-day export window, 7-year finance, 2-year audit, 30-day deletion)', () => {
    render(<PrivacyRetentionSection />);
    expect(screen.getByRole('heading', { level: 2, name: '7. Data Retention and Deletion' })).toBeInTheDocument();
    const list = within(screen.getByRole('list'));
    expect(list.getAllByRole('listitem')).toHaveLength(7);
    expect(list.getByText(/institutions have 90 days to export their data/)).toBeInTheDocument();
    expect(list.getByText(/retained for up to 7 years/)).toBeInTheDocument();
    expect(list.getByText(/minimum of 2 years/)).toBeInTheDocument();
    expect(list.getByText(/processed within 30 days/)).toBeInTheDocument();
  });

  it('section 8 lists the seven data-subject rights in order', () => {
    render(<PrivacyYourRightsSection />);
    expect(screen.getByRole('heading', { level: 2, name: '8. Your Rights' })).toBeInTheDocument();
    expect(items().map((t) => t?.split(':')[0])).toEqual([
      'Right of access',
      'Right to rectification',
      'Right to erasure',
      'Right to data portability',
      'Right to object',
      'Right to restrict processing',
      'Right to withdraw consent',
    ]);
  });

  it('section 9 discloses essential, preference and analytics cookies and denies advertising trackers', () => {
    render(<PrivacyCookiesSection />);
    expect(screen.getByRole('heading', { level: 2, name: '9. Cookies and Local Storage' })).toBeInTheDocument();
    expect(items()).toHaveLength(6);
    expect(items()).toContain('We do not use third-party advertising cookies or trackers');
    expect(items()?.[0]).toMatch(/^Essential cookies:/);
  });
});
