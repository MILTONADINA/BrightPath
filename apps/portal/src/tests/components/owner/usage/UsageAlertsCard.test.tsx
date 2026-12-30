import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';

import { UsageAlertsCard } from '@/components/owner/usage/UsageAlertsCard';

describe('UsageAlertsCard', () => {
  it('shows each usage alert as an accessible alert with title, message and action button', () => {
    render(<UsageAlertsCard organizationId="org-1" />);
    expect(screen.getByText('Usage Alerts')).toBeInTheDocument();
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(2);

    expect(within(alerts[0]).getByText('Storage Approaching Limit')).toBeInTheDocument();
    expect(within(alerts[0]).getByText(/used 80% of your storage allocation/)).toBeInTheDocument();
    expect(within(alerts[0]).getByRole('button', { name: 'Upgrade Plan' })).toBeInTheDocument();

    expect(within(alerts[1]).getByText('High Transaction Volume')).toBeInTheDocument();
    expect(within(alerts[1]).getByText(/trending 20% higher/)).toBeInTheDocument();
    expect(within(alerts[1]).getByRole('button', { name: 'View Details' })).toBeInTheDocument();

    expect(screen.queryByText('No alerts at this time')).toBeNull();
  });

  it('renders the warning alert with error severity and the informational one without', () => {
    render(<UsageAlertsCard organizationId="org-1" />);
    const [warning, info] = screen.getAllByRole('alert');
    expect(warning.className).toMatch(/MuiAlert-.*[Ee]rror/);
    expect(info.className).not.toMatch(/MuiAlert-.*[Ee]rror/);
  });

});
