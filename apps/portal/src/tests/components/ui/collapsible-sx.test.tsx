import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';

describe('Collapsible sx forwarding', () => {
  it('forwards sx to the root box', () => {
    const { container } = render(
      <Collapsible sx={{ backgroundColor: 'rgb(0, 0, 255)' }}>
        <CollapsibleTrigger>Toggle</CollapsibleTrigger>
      </Collapsible>
    );
    expect(container.firstElementChild).toHaveStyle({ backgroundColor: 'rgb(0, 0, 255)' });
  });

  it('forwards sx to the trigger button and the content collapse root', () => {
    const { container } = render(
      <Collapsible defaultOpen>
        <CollapsibleTrigger sx={{ color: 'rgb(255, 0, 0)' }}>Toggle</CollapsibleTrigger>
        <CollapsibleContent sx={{ padding: '7px' }}>Body</CollapsibleContent>
      </Collapsible>
    );
    expect(screen.getByRole('button', { name: 'Toggle' })).toHaveStyle({
      color: 'rgb(255, 0, 0)',
    });
    expect(container.querySelector('.MuiCollapse-root')).toHaveStyle({ padding: '7px' });
  });
});
