import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

import { Sheet, SheetContent } from '@/components/ui/sheet';

describe('SheetContent sx forwarding', () => {
  it('forwards sx to the MUI drawer paper and overrides the shim default', () => {
    render(
      <Sheet open>
        <SheetContent sx={{ backgroundColor: 'rgb(0, 128, 0)', p: 0 }}>Panel</SheetContent>
      </Sheet>
    );
    const paper = document.querySelector('.MuiDrawer-paper');
    expect(paper).not.toBeNull();
    expect(paper).toHaveStyle({ backgroundColor: 'rgb(0, 128, 0)' });
    expect(paper).toHaveStyle({ padding: '0px' });
  });
});
