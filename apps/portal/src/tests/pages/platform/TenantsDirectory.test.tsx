import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import TenantsDirectory from '@/pages/platform/TenantsDirectory';

describe('TenantsDirectory', () => {
  it('shows the page heading and its purpose', () => {
    render(<TenantsDirectory />);
    expect(screen.getByRole('heading', { level: 1, name: 'Tenants Directory' })).toBeInTheDocument();
    expect(screen.getByText('List and search tenants with health badges')).toBeInTheDocument();
  });
});
