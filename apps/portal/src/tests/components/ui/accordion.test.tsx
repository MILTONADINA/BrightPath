import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
  AccordionIcon,
} from '@/components/ui/accordion';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('Accordion', () => {
  it('renders without crashing', () => {
    wrap(
      <Accordion>
        <AccordionItem value="item-1">
          <AccordionTrigger>Question 1</AccordionTrigger>
          <AccordionContent>Answer 1</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    expect(screen.getByText('Question 1')).toBeTruthy();
  });

  it('renders trigger text', () => {
    wrap(
      <Accordion>
        <AccordionItem value="a">
          <AccordionTrigger>FAQ Answer</AccordionTrigger>
          <AccordionContent>Details here</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    expect(screen.getByText('FAQ Answer')).toBeTruthy();
  });

  it('renders multiple items', () => {
    wrap(
      <Accordion type="multiple">
        <AccordionItem value="one">
          <AccordionTrigger>Item One</AccordionTrigger>
          <AccordionContent>Content One</AccordionContent>
        </AccordionItem>
        <AccordionItem value="two">
          <AccordionTrigger>Item Two</AccordionTrigger>
          <AccordionContent>Content Two</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    expect(screen.getByText('Item One')).toBeTruthy();
    expect(screen.getByText('Item Two')).toBeTruthy();
  });

  it('supports defaultValue', () => {
    wrap(
      <Accordion defaultValue="item-1">
        <AccordionItem value="item-1">
          <AccordionTrigger>Q1</AccordionTrigger>
          <AccordionContent>A1</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    // item-1 starts expanded — content visible
    expect(screen.getByText('A1')).toBeTruthy();
  });

  it('calls onValueChange when item toggled', () => {
    const onValueChange = vi.fn();
    wrap(
      <Accordion onValueChange={onValueChange}>
        <AccordionItem value="v1">
          <AccordionTrigger>Click me</AccordionTrigger>
          <AccordionContent>Content</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    // MUI Accordion summary click
    const summary = screen.getByText('Click me').closest('[role="button"], button, .MuiAccordionSummary-root') ||
      screen.getByText('Click me');
    fireEvent.click(summary);
    expect(onValueChange).toHaveBeenCalled();
  });

  it('renders disabled AccordionItem', () => {
    wrap(
      <Accordion>
        <AccordionItem value="d1" disabled>
          <AccordionTrigger>Disabled Item</AccordionTrigger>
          <AccordionContent>Content</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    expect(screen.getByText('Disabled Item')).toBeTruthy();
  });

  it('exports AccordionIcon', () => {
    expect(AccordionIcon).toBeTruthy();
  });

  it('renders with className', () => {
    const { container } = wrap(
      <Accordion className="my-accordion">
        <AccordionItem value="c1">
          <AccordionTrigger>T</AccordionTrigger>
          <AccordionContent>C</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    expect(container.querySelector('.my-accordion')).toBeTruthy();
  });
});
