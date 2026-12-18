import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';

import {
  SidebarProvider,
  Sidebar,
  SidebarTrigger,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarMenuSub,
  SidebarMenuSubItem,
  SidebarMenuSubButton,
  useSidebar,
} from '@/components/ui/sidebar';

function StateProbe() {
  const { open, state } = useSidebar();
  return <span data-testid="probe">{`${String(open)}:${state}`}</span>;
}

describe('SidebarProvider / SidebarTrigger', () => {
  it('starts expanded by default and the "Toggle sidebar" button collapses and re-expands it', () => {
    render(
      <SidebarProvider>
        <SidebarTrigger />
        <StateProbe />
      </SidebarProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('true:expanded');
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    expect(screen.getByTestId('probe')).toHaveTextContent('false:collapsed');
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    expect(screen.getByTestId('probe')).toHaveTextContent('true:expanded');
  });

  it('honours defaultOpen={false}', () => {
    render(
      <SidebarProvider defaultOpen={false}>
        <StateProbe />
      </SidebarProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('false:collapsed');
  });
});

describe('Sidebar layout parts', () => {
  it('renders an <aside> carrying the collapsible mode, with header, content and footer children', () => {
    render(
      <Sidebar collapsible="icon" aria-label="Main navigation">
        <SidebarHeader>Header text</SidebarHeader>
        <SidebarContent>Content text</SidebarContent>
        <SidebarFooter>Footer text</SidebarFooter>
      </Sidebar>,
    );
    const aside = screen.getByRole('complementary', { name: 'Main navigation' });
    expect(aside).toHaveAttribute('data-collapsible', 'icon');
    expect(within(aside).getByText('Header text')).toBeInTheDocument();
    expect(within(aside).getByText('Content text')).toBeInTheDocument();
    expect(within(aside).getByText('Footer text')).toBeInTheDocument();
  });

  it('defaults the collapsible mode to "offcanvas"', () => {
    render(<Sidebar aria-label="Nav" />);
    expect(screen.getByRole('complementary', { name: 'Nav' })).toHaveAttribute('data-collapsible', 'offcanvas');
  });
});

describe('Sidebar menu parts', () => {
  it('renders a labelled group with a list of menu items and marks the active button as selected', () => {
    render(
      <SidebarGroup>
        <SidebarGroupLabel>Academics</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton isActive tooltip="Go to classes">Classes</SidebarMenuButton>
            </SidebarMenuItem>
            <SidebarMenuItem>
              <SidebarMenuButton>Exams</SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>,
    );
    expect(screen.getByText('Academics')).toBeInTheDocument();
    const classes = screen.getByRole('button', { name: 'Classes' });
    expect(classes).toHaveClass('Mui-selected');
    expect(classes).toHaveAttribute('title', 'Go to classes');
    expect(screen.getByRole('button', { name: 'Exams' })).not.toHaveClass('Mui-selected');
    // the group label renders as a list subheader <li>, plus one <li> per menu item
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('asChild clones the child link with aria-current="page" and the tooltip as title', () => {
    render(
      <SidebarMenuButton asChild isActive tooltip="Dashboard home">
        <a href="/home">Home</a>
      </SidebarMenuButton>,
    );
    const link = screen.getByRole('link', { name: 'Home' });
    expect(link).toHaveAttribute('aria-current', 'page');
    expect(link).toHaveAttribute('title', 'Dashboard home');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('asChild without isActive sets no aria-current', () => {
    render(
      <SidebarMenuButton asChild>
        <a href="/x">Other</a>
      </SidebarMenuButton>,
    );
    expect(screen.getByRole('link', { name: 'Other' })).not.toHaveAttribute('aria-current');
  });

  it('renders a nested sub-menu list whose sub-buttons are clickable list items', () => {
    let clicks = 0;
    render(
      <SidebarMenuSub aria-label="Sub menu">
        <SidebarMenuSubItem>
          <SidebarMenuSubButton onClick={() => { clicks += 1; }}>Term 1</SidebarMenuSubButton>
        </SidebarMenuSubItem>
      </SidebarMenuSub>,
    );
    const list = screen.getByRole('list', { name: 'Sub menu' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    fireEvent.click(within(list).getByRole('button', { name: 'Term 1' }));
    expect(clicks).toBe(1);
  });
});
