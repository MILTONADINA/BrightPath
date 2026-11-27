import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { APIKeyAvailabilityNotice } from './APIKeyAvailabilityNotice';

describe('APIKeyAvailabilityNotice', () => {
  it('states that API-key authentication is unavailable and no list appears without notes', () => {
    render(<APIKeyAvailabilityNotice />);
    expect(screen.getByText('API-key authentication is not available')).toBeInTheDocument();
    expect(screen.getByText(/does not currently accept API keys/)).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('lists each supplied note beneath the warning', () => {
    render(<APIKeyAvailabilityNotice notes={['Legacy key ending 4X9B', 'Revoke before 2027']} />);
    const items = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(items).toEqual(['Legacy key ending 4X9B', 'Revoke before 2027']);
  });
});
