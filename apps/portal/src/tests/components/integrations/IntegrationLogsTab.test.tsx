import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { IntegrationLogsTab } from '@/components/integrations/IntegrationLogsTab';

describe('IntegrationLogsTab', () => {
  it('renders the Integration Logs card with its description and makes no request controls available', () => {
    render(<IntegrationLogsTab />);
    expect(screen.getByText('Integration Logs')).toBeInTheDocument();
    expect(screen.getByText('View API calls and integration activity')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
