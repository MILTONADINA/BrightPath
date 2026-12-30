import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

import { IntellectualPropertySection, LimitationOfLiabilitySection, IndemnificationSection, GoverningLawSection, TerminationSection, ChangesToTermsSection, ContactSection, TermsFooter } from '@/pages/TermsLegalSections';

const wrap = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('Terms legal sections (7-13)', () => {
  it('section 7 is a level-2 heading stating the licence is non-exclusive and revocable', () => {
    wrap(<IntellectualPropertySection />);
    expect(screen.getByRole('heading', { level: 2, name: '7. Intellectual Property' })).toBeInTheDocument();
    expect(screen.getByText(/non-exclusive, non-transferable, revocable licence/)).toBeInTheDocument();
  });

  it('section 8 lists the five liability limits including the 12-month aggregate cap', () => {
    wrap(<LimitationOfLiabilitySection />);
    expect(screen.getByRole('heading', { level: 2, name: '8. Limitation of Liability' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getByText(/twelve \(12\) months preceding the claim/)).toBeInTheDocument();
  });

  it('section 9 is the indemnification clause covering legal fees', () => {
    wrap(<IndemnificationSection />);
    expect(screen.getByRole('heading', { level: 2, name: '9. Indemnification' })).toBeInTheDocument();
    expect(screen.getByText(/reasonable legal fees/)).toBeInTheDocument();
  });

  it('section 10 lists six dispute clauses naming Kenyan law and NCIA arbitration', () => {
    wrap(<GoverningLawSection />);
    expect(screen.getByRole('heading', { level: 2, name: '10. Governing Law and Dispute Resolution' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(6);
    expect(screen.getByText(/laws of the Republic of Kenya/)).toBeInTheDocument();
    expect(screen.getByText(/binding arbitration under NCIA rules/)).toBeInTheDocument();
  });

  it('section 11 lists four termination terms including 14 days written notice', () => {
    wrap(<TerminationSection />);
    expect(screen.getByRole('heading', { level: 2, name: '11. Termination' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText(/14 days written notice/)).toBeInTheDocument();
  });

  it('section 12 promises at least 30 days notice of material changes', () => {
    wrap(<ChangesToTermsSection />);
    expect(screen.getByRole('heading', { level: 2, name: '12. Changes to These Terms' })).toBeInTheDocument();
    expect(screen.getByText(/at least 30 days before the\s+changes take effect/)).toBeInTheDocument();
  });

  it('section 13 gives the legal department contact email and web address', () => {
    wrap(<ContactSection />);
    expect(screen.getByRole('heading', { level: 2, name: '13. Contact Information' })).toBeInTheDocument();
    expect(screen.getByText('Legal Department')).toBeInTheDocument();
    expect(screen.getByText('Email: miltonadina@gmail.com')).toBeInTheDocument();
    expect(screen.getByText('Web: https://marketing-plum-sigma.vercel.app/contact')).toBeInTheDocument();
  });

  it('footer links to the privacy policy and security information routes', () => {
    const { container } = wrap(<TermsFooter />);
    const footer = within(container);
    expect(footer.getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute('href', '/privacy');
    expect(footer.getByRole('link', { name: 'Security Information' })).toHaveAttribute('href', '/security-info');
  });
});
