import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { Breadcrumb, BreadcrumbLink, BreadcrumbPage } from '@/components/ui/breadcrumb';

describe('Breadcrumb sx forwarding', () => {
  it('forwards sx to the MUI breadcrumbs root', () => {
    const { container } = render(
      <Breadcrumb sx={{ backgroundColor: 'rgb(0, 0, 255)' }}>
        <BreadcrumbLink href="/a">Home</BreadcrumbLink>
        <BreadcrumbPage>Here</BreadcrumbPage>
      </Breadcrumb>
    );
    expect(container.querySelector('.MuiBreadcrumbs-root')).toHaveStyle({
      backgroundColor: 'rgb(0, 0, 255)',
    });
  });

  it('forwards sx to the link and page roots', () => {
    render(
      <Breadcrumb>
        <BreadcrumbLink href="/a" sx={{ color: 'rgb(255, 0, 0)' }}>
          Home
        </BreadcrumbLink>
        <BreadcrumbPage sx={{ fontSize: '2rem' }}>Here</BreadcrumbPage>
      </Breadcrumb>
    );
    expect(screen.getByText('Home')).toHaveStyle({ color: 'rgb(255, 0, 0)' });
    expect(screen.getByText('Here')).toHaveStyle({ fontSize: '2rem' });
  });
});
