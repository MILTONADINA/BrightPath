import { describe, it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';

import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';

describe('SelectContent sx forwarding', () => {
  it('forwards sx to the MUI menu paper when the menu is open', () => {
    render(
      <Select defaultValue="a">
        <SelectTrigger aria-label="pick">
          <SelectValue placeholder="Pick" />
        </SelectTrigger>
        <SelectContent sx={{ backgroundColor: 'rgb(0, 0, 255)' }}>
          <SelectItem value="a">Alpha</SelectItem>
          <SelectItem value="b">Beta</SelectItem>
        </SelectContent>
      </Select>
    );
    fireEvent.mouseDown(screen.getByRole('combobox'));
    const paper = document.querySelector('.MuiMenu-paper');
    expect(paper).not.toBeNull();
    expect(paper).toHaveStyle({ backgroundColor: 'rgb(0, 0, 255)' });
  });
});
