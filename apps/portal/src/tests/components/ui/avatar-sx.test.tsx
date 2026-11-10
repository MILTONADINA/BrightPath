import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { Avatar, AvatarFallback } from '@/components/ui/avatar';

describe('Avatar sx forwarding', () => {
  it('forwards sx on AvatarFallback to the rendered fallback content', () => {
    render(
      <Avatar>
        <AvatarFallback sx={{ color: 'rgb(255, 0, 0)' }}>AB</AvatarFallback>
      </Avatar>
    );
    expect(screen.getByText('AB')).toHaveStyle({ color: 'rgb(255, 0, 0)' });
  });

  it('forwards sx on Avatar to the MUI avatar root', () => {
    const { container } = render(
      <Avatar sx={{ width: 77 }}>
        <AvatarFallback>CD</AvatarFallback>
      </Avatar>
    );
    expect(container.querySelector('.MuiAvatar-root')).toHaveStyle({ width: '77px' });
  });
});
