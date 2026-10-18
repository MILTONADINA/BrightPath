/**
 * Secure form wrapper with automatic sanitization and CSRF protection
 */

import { FormEvent, ReactNode } from 'react';
import { sanitizeObject } from '@/lib/input-sanitization';
import { addCSRFHeader } from '@/lib/csrf';
import { useRateLimiter } from '@/hooks/useRateLimiter';
import { reportActionError } from './guardAction';

interface SecureFormProps {
  children: ReactNode;
  onSubmit: (data: Record<string, unknown>) => void | Promise<void>;
  rateLimitKey?: string;
  maxRequests?: number;
  className?: string;
  sanitize?: boolean;
  csrfProtection?: boolean;
}

/**
 * Form component with built-in security features
 * - Automatic input sanitization
 * - CSRF protection
 * - Rate limiting
 * - XSS prevention
 */
export function SecureForm({
  children,
  onSubmit,
  rateLimitKey,
  maxRequests,
  className,
  sanitize = true,
  csrfProtection = true,
}: SecureFormProps) {
  const { checkLimit } = useRateLimiter({
    key: rateLimitKey || 'form_submit',
    maxRequests: maxRequests || 10,
    windowMs: 60000, // 1 minute
  });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // currentTarget is cleared once the event dispatch ends, so capture it before any await.
    const form = e.currentTarget;

    try {
      // Check rate limit
      if (rateLimitKey && !(await checkLimit())) {
        return;
      }

      // Get form data
      const formData = new FormData(form);
      const data: Record<string, unknown> = {};

      formData.forEach((value, key) => {
        // Handle multiple values (checkboxes, multi-select)
        if (data[key]) {
          if (Array.isArray(data[key])) {
            data[key].push(value);
          } else {
            data[key] = [data[key], value];
          }
        } else {
          data[key] = value;
        }
      });

      // Sanitize inputs
      const sanitizedData = sanitize ? sanitizeObject(data) : data;

      // Add CSRF token if enabled
      if (csrfProtection) {
        const headers = await addCSRFHeader();
        sanitizedData._csrfToken = (headers as Record<string, string>)['X-CSRF-Token'];
      }

      // Call onSubmit
      await onSubmit(sanitizedData);
    } catch (error) {
      reportActionError(error, "Could not submit form");
    }
  };

  return (
    <form onSubmit={(e) => { void handleSubmit(e); /* handleSubmit catches its own errors */ }} className={className}>
      {children}
    </form>
  );
}
