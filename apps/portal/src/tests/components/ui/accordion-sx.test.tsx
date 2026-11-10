import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';

import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';

describe('AccordionItem sx forwarding', () => {
  it('forwards sx to the MUI accordion root', () => {
    const { container } = render(
      <Accordion>
        <AccordionItem value="a" sx={{ backgroundColor: 'rgb(0, 0, 255)' }}>
          <AccordionTrigger>Section</AccordionTrigger>
          <AccordionContent>Body</AccordionContent>
        </AccordionItem>
      </Accordion>
    );
    expect(container.querySelector('.MuiAccordion-root')).toHaveStyle({
      backgroundColor: 'rgb(0, 0, 255)',
    });
  });
});
