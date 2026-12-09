/**
 * Form wrapper with automatic sanitization and a client rate-limit courtesy.
 *
 * CSRF is not handled here: every portal request goes through the same-origin
 * BFF client, which attaches the session-bound BFF CSRF proof (ADR-005,
 * lib/web-session/csrf-proof.ts). The old client-generated token was checked
 * by no endpoint and was removed with its storage (gate [75]).
 */

import { FormEvent, ReactNode } from 'react';
import { sanitizeObject } from '@/lib/input-sanitization';
import { useRateLimiter } from '@/hooks/useRateLimiter';
import { reportActionError } from './guardAction';

interface SecureFormProps {
  children: ReactNode;
  onSubmit: (data: Record<string, unknown>) => void | Promise<void>;
  rateLimitKey?: string;
  maxRequests?: number;
  className?: string;
  sanitize?: boolean;
}

/**
 * Form component with built-in security features
 * - Automatic input sanitization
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
      let data: Record<string, unknown> = {};

      formData.forEach((value, key) => {
        // Handle multiple values (checkboxes, multi-select)
        if (data[key]) {
          if (Array.isArray(data[key])) {
            data[key].push(value);
          } else {
            data = { ...data, [key]: [data[key], value] };
          }
        } else {
          data = { ...data, [key]: value };
        }
      });

      // Sanitize inputs
      const sanitizedData = sanitize ? sanitizeObject(data) : data;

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
