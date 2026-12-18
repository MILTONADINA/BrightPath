import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { Toast, ToastProvider, ToastViewport, ToastTitle, ToastDescription, ToastClose, ToastAction } from '@/components/ui/toast';

describe('Toast compatibility components', () => {
  it('Toast renders its children in a div carrying the variant and forwards the ref', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Toast ref={ref} variant="destructive" role="alert">Saved failed</Toast>);
    const el = screen.getByRole('alert');
    expect(el).toHaveTextContent('Saved failed');
    expect(el).toHaveAttribute('data-variant', 'destructive');
    expect(ref.current).toBe(el);
  });

  it('Toast keeps open/onOpenChange off the DOM element', () => {
    render(<Toast role="status" open onOpenChange={() => undefined}>x</Toast>);
    const el = screen.getByRole('status');
    expect(el).not.toHaveAttribute('open');
    expect(el).not.toHaveAttribute('onOpenChange');
  });

  it('ToastProvider, ToastTitle, ToastDescription and ToastAction pass their children through unchanged', () => {
    const { container } = render(
      <ToastProvider>
        <ToastTitle><span>Title</span></ToastTitle>
        <ToastDescription><span>Desc</span></ToastDescription>
        <ToastAction><button type="button">Undo</button></ToastAction>
      </ToastProvider>,
    );
    expect(container.innerHTML).toBe('<span>Title</span><span>Desc</span><button type="button">Undo</button>');
  });

  it('ToastViewport and ToastClose render nothing', () => {
    const { container } = render(<><ToastViewport /><ToastClose /></>);
    expect(container.innerHTML).toBe('');
  });
});
