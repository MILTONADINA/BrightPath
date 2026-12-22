import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import GoogleSSOSetup, { OAUTH_NOT_AVAILABLE_NOTICE } from '@/pages/integrations/GoogleSSOSetup';

describe('GoogleSSOSetup', () => {
  it('states that external sign-in is unavailable and offers no sign-in or setup control', () => {
    render(<GoogleSSOSetup />);
    expect(screen.getByRole('heading', { level: 1, name: 'External sign-in' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(OAUTH_NOT_AVAILABLE_NOTICE);
    expect(OAUTH_NOT_AVAILABLE_NOTICE).toBe(
      'Signing in with an external account is not available. Staff sign in with their email and password.',
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
