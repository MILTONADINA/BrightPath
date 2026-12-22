import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { DeploymentOptionsCard } from '@/components/admin/DeploymentOptionsCard';

describe('DeploymentOptionsCard', () => {
  it('shows the title, both option headings and the four alternative deployment targets', () => {
    render(<DeploymentOptionsCard />);
    expect(screen.getByText('Deployment Options')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Current Platform (Recommended)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Alternative Deployment Options' })).toBeInTheDocument();
    const items = within(screen.getByRole('list')).getAllByRole('listitem').map((li) => li.textContent?.split(' - ')[0]);
    expect(items).toEqual(['Vercel', 'Netlify', 'AWS Amplify', 'Self-hosted']);
    expect(screen.getByRole('alert')).toHaveTextContent('Note:');
  });
});
