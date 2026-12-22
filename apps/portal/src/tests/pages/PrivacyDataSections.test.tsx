import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { PrivacyDataCollectionSection, PrivacyDataProcessingSection, PrivacyDataStorageSection, PrivacyThirdPartySection } from '@/pages/PrivacyDataSections';

describe('Privacy data sections (1-4)', () => {
  it('section 1 lists 13 collected data categories under three sub-headings', () => {
    render(<PrivacyDataCollectionSection />);
    expect(screen.getByRole('heading', { level: 2, name: '1. Data We Collect' })).toBeInTheDocument();
    expect(screen.getByText('1.1 Information Provided by Schools and Users')).toBeInTheDocument();
    expect(screen.getByText('1.2 Automatically Collected Information')).toBeInTheDocument();
    expect(screen.getByText('1.3 Data from Third Parties')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(13);
  });

  it('section 2 lists eight processing purposes and states the legal basis', () => {
    render(<PrivacyDataProcessingSection />);
    expect(screen.getByRole('heading', { level: 2, name: '2. How We Process Your Data' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(8);
    expect(screen.getByText('Legal basis for processing:')).toBeInTheDocument();
  });

  it('section 3 describes tenant_id scoping and the infrastructure sub-section', () => {
    render(<PrivacyDataStorageSection />);
    expect(screen.getByRole('heading', { level: 2, name: '3. Data Storage and Tenant Isolation' })).toBeInTheDocument();
    expect(screen.getByText(/scoped by a unique tenant identifier \(tenant_id\)/)).toBeInTheDocument();
    expect(screen.getByText('3.1 Infrastructure and Encryption')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(9);
  });

  it('section 4 states no data is sold and lists each third-party category', () => {
    render(<PrivacyThirdPartySection />);
    expect(screen.getByRole('heading', { level: 2, name: '4. Third-Party Services' })).toBeInTheDocument();
    expect(screen.getByText(/We do not sell\s+personal data to any third party/)).toBeInTheDocument();
    for (const category of ['Monitoring and Error Tracking', 'Push Notifications', 'Payment Processing', 'Hosting and Infrastructure']) {
      expect(screen.getByText(category)).toBeInTheDocument();
    }
    expect(screen.getByText(/browser error monitoring is off/)).toBeInTheDocument();
  });
});
