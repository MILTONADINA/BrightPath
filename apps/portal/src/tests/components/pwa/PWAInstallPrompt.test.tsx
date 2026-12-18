import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

import { PWAInstallPrompt } from '@/components/pwa/PWAInstallPrompt';

describe('PWAInstallPrompt', () => {
  it('is disabled: renders no install prompt markup at all', () => {
    const { container } = render(<PWAInstallPrompt />);
    expect(container.innerHTML).toBe('');
  });

  it('does not register a beforeinstallprompt listener (dispatching one changes nothing)', () => {
    const { container } = render(<PWAInstallPrompt />);
    window.dispatchEvent(new Event('beforeinstallprompt'));
    expect(container.innerHTML).toBe('');
  });
});
