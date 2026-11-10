import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

import { Slider } from '@/components/ui/slider';

describe('Slider sx forwarding', () => {
  it('forwards sx to the MUI slider root', () => {
    const { container } = render(
      <Slider defaultValue={[10]} sx={{ backgroundColor: 'rgb(0, 128, 0)' }} />
    );
    expect(container.querySelector('.MuiSlider-root')).toHaveStyle({
      backgroundColor: 'rgb(0, 128, 0)',
    });
  });
});
