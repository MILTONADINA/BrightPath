import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbCurrentLink, BreadcrumbSeparator } from '@/components/ui/breadcrumb';

describe('Breadcrumb', () => {
  it('renders a navigation landmark listing each crumb with the default "/" separator', () => {
    render(
      <Breadcrumb>
        <BreadcrumbLink href="/home">Home</BreadcrumbLink>
        <BreadcrumbPage>Students</BreadcrumbPage>
      </Breadcrumb>,
    );
    const nav = screen.getByRole('navigation');
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Home');
    expect(items[1]).toHaveTextContent('Students');
    expect(nav).toHaveTextContent('Home/Students');
  });

  it('uses a custom separator when given one', () => {
    render(
      <Breadcrumb separator=">">
        <span>A</span>
        <span>B</span>
      </Breadcrumb>,
    );
    expect(screen.getByRole('navigation')).toHaveTextContent('A>B');
  });

  it('BreadcrumbList is the same landmark component as Breadcrumb', () => {
    expect(BreadcrumbList).toBe(Breadcrumb);
    render(<BreadcrumbList><span>Only</span></BreadcrumbList>);
    expect(screen.getByRole('navigation')).toHaveTextContent('Only');
  });

  it('BreadcrumbItem wraps its content in a span carrying the className', () => {
    render(<BreadcrumbItem className="crumb">content</BreadcrumbItem>);
    const el = screen.getByText('content');
    expect(el.tagName).toBe('SPAN');
    expect(el).toHaveClass('crumb');
  });

  it('BreadcrumbLink renders a link to its href', () => {
    render(<BreadcrumbLink href="/students">Students</BreadcrumbLink>);
    expect(screen.getByRole('link', { name: 'Students' })).toHaveAttribute('href', '/students');
  });

  it('BreadcrumbLink with asChild renders the child element instead of its own link', () => {
    render(<BreadcrumbLink asChild><a href="/custom">Custom</a></BreadcrumbLink>);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/custom');
  });

  it('BreadcrumbPage (and its BreadcrumbCurrentLink alias) render plain text, not a link', () => {
    expect(BreadcrumbCurrentLink).toBe(BreadcrumbPage);
    render(<BreadcrumbPage className="current">Grades</BreadcrumbPage>);
    expect(screen.getByText('Grades')).toHaveClass('current');
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('BreadcrumbSeparator defaults to "/" and renders custom content when given', () => {
    const { rerender } = render(<BreadcrumbSeparator className="sep" />);
    expect(screen.getByText('/')).toHaveClass('sep');
    rerender(<BreadcrumbSeparator>›</BreadcrumbSeparator>);
    expect(screen.getByText('›')).toBeInTheDocument();
    expect(screen.queryByText('/')).toBeNull();
  });
});
