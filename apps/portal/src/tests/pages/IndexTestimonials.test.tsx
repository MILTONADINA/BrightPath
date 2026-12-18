import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { IndexTestimonials } from '@/pages/IndexTestimonials';

describe('IndexTestimonials', () => {
  it('renders the section heading and three quoted testimonials with five stars each', () => {
    const { container } = render(<IndexTestimonials />);
    expect(screen.getByRole('heading', { level: 2, name: 'Trusted by schools across Africa' })).toBeInTheDocument();
    const quotes = Array.from(container.querySelectorAll('p')).filter((p) => /^".+"$/.test(p.textContent ?? ''));
    expect(quotes).toHaveLength(3);
    expect(container.querySelectorAll('[data-testid="StarIcon"]')).toHaveLength(15);
  });
});
