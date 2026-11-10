import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { useForm } from 'react-hook-form';

import { Form, FormField, FormItem, FormControl, FormDescription } from '@/components/ui/form';

function TestFormDescription() {
  const methods = useForm({ defaultValues: { name: '' } });
  return (
    <Form {...methods}>
      <FormField
        name="name"
        control={methods.control}
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <input {...field} aria-label="name" />
            </FormControl>
            <FormDescription sx={{ color: 'rgb(255, 0, 0)' }}>Enter your name</FormDescription>
          </FormItem>
        )}
      />
    </Form>
  );
}

describe('FormDescription sx forwarding', () => {
  it('forwards sx to the MUI helper text root', () => {
    render(<TestFormDescription />);
    expect(screen.getByText('Enter your name')).toHaveStyle({ color: 'rgb(255, 0, 0)' });
  });
});
