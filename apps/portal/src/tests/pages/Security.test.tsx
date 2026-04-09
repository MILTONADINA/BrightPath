/**
 * Tests for Security page
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

vi.mock('react-router-dom', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ children, ...p }: any) => <a {...p}>{children}</a>,
}));

import Security from '@/pages/Security';

describe('Security page', () => {
  it('renders without crash', () => {
    render(<Security />);
    expect(screen.getByText('Security Overview')).toBeInTheDocument();
  });

  it('shows security commitment description', () => {
    render(<Security />);
    expect(screen.getByText('How we protect your data and ensure platform security')).toBeInTheDocument();
  });

  it('shows Our Security Commitment card', () => {
    render(<Security />);
    expect(screen.getByText('Our Security Commitment')).toBeInTheDocument();
  });

  it('shows Data Encryption card', () => {
    render(<Security />);
    expect(screen.getByText('Data Encryption')).toBeInTheDocument();
  });

  it('shows Access Control card', () => {
    render(<Security />);
    expect(screen.getByText('Access Control')).toBeInTheDocument();
  });

  it('shows Multi-Tenant Isolation card', () => {
    render(<Security />);
    expect(screen.getByText('Multi-Tenant Isolation')).toBeInTheDocument();
  });

  it('shows Audit Logging card', () => {
    render(<Security />);
    expect(screen.getByText('Audit Logging')).toBeInTheDocument();
  });

  it('shows Security Features section', () => {
    render(<Security />);
    expect(screen.getByText('Security Features')).toBeInTheDocument();
    expect(screen.getByText('Infrastructure Security')).toBeInTheDocument();
    expect(screen.getByText('Application Security')).toBeInTheDocument();
  });

  it('shows Compliance section', () => {
    render(<Security />);
    expect(screen.getByText('Compliance & Standards')).toBeInTheDocument();
  });

  it('shows Data Backup section', () => {
    render(<Security />);
    expect(screen.getByText('Data Backup & Recovery')).toBeInTheDocument();
  });

  it('shows Report a Security Issue card', () => {
    render(<Security />);
    expect(screen.getByText('Report a Security Issue')).toBeInTheDocument();
    expect(screen.getByText('miltonadina@gmail.com')).toBeInTheDocument();
  });

  it('shows Back to Home link', () => {
    render(<Security />);
    expect(screen.getByText('Back to Home')).toBeInTheDocument();
  });
});
