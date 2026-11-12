import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { ThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Spec: features/feature-32-recruitment.md US-32.2 (applicant side) and
// "Decisions applied 2026-10-09": O-32-1 (no applicant surface in release 1)
// and OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS (no applicant token). The page
// renders only the closed state and performs no submission call.

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ApplicationIntake from '@/pages/careers/ApplicationIntake';

beforeEach(() => {
  get.mockReset();
  post.mockReset();
});

describe('US-32.2 ApplicationIntake (careers)', () => {
  it('US-32.2 renders only the not-accepting-applications state', () => {
    render(<ThemeProvider theme={lightTheme}><ApplicationIntake /></ThemeProvider>);
    expect(screen.getByRole('heading', { level: 1, name: 'Apply for a job' })).toBeInTheDocument();
    expect(screen.getByTestId('application-intake-closed')).toHaveTextContent('Not accepting applications in this release');
  });

  it('US-32.2 offers no form field and no submit control', () => {
    render(<ThemeProvider theme={lightTheme}><ApplicationIntake /></ThemeProvider>);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(document.querySelector('form')).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it('US-32.2 performs no network call and stores nothing locally', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<ThemeProvider theme={lightTheme}><ApplicationIntake /></ThemeProvider>);
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it('US-32.2 exposes a labelled main landmark for assistive technology', () => {
    render(<ThemeProvider theme={lightTheme}><ApplicationIntake /></ThemeProvider>);
    expect(screen.getByRole('main', { name: 'Apply for a job' })).toBeInTheDocument();
  });
});

// D4 journey anchors (features/anchors/BPA-RECRUITMENT.json, PRODUCT-D4 VITEST
// rows). The case names below are the contract strings and must stay verbatim.
// O-32-1 (decided): no applicant surface in release 1, so the journey proves
// the closed state collects nothing and issues no submission request.
describe('D4 journey anchors: ApplicationIntake', () => {
  it('journey: BP-RECRUITMENT-DATA-MINIMIZATION-AC-001: Without field-specific necessity/timing/reviewer/fairness authority, protected traits, photo', () => {
    render(<ThemeProvider theme={lightTheme}><ApplicationIntake /></ThemeProvider>);
    const forbidden = /photo|photograph|gender|sex|religion|ethnic|tribe|race|marital|family|children|health|disability|date of birth|age|credit|social media|facebook|instagram|linkedin|nationality/i;
    expect(screen.queryByLabelText(forbidden)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByRole('spinbutton')).toBeNull();
    expect(document.querySelector('input, select, textarea')).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
    expect(document.querySelector('img, video, canvas')).toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('journey: BP-RECRUITMENT-DATA-MINIMIZATION-AC-002: A prospective applicant can submit the accessible minimum application for the exact published', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    render(<ThemeProvider theme={lightTheme}><ApplicationIntake /></ThemeProvider>);
    // Accessible closed state: labelled landmark, heading and a status message.
    expect(screen.getByRole('main', { name: 'Apply for a job' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Not accepting applications in this release');
    expect(screen.getByRole('status')).toHaveTextContent('Nothing has been sent and nothing about you has been stored');
    // No submission control and no request of any kind: nothing can create an application, account or contact.
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.querySelector('form')).toBeNull();
    expect(get).not.toHaveBeenCalled();
    expect(post).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });
});
