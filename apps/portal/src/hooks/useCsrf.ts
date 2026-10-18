/**
 * CSRF protection hook
 */

import { useState, useEffect } from 'react';
import { prodConsole } from '@/lib/production-logger';
import { generateCsrfToken, getCsrfToken, validateCsrfToken } from '@/lib/csrf';

export function useCsrf() {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initToken = async () => {
      try {
        const existingToken = await getCsrfToken();
        if (existingToken) {
          setToken(existingToken);
        } else {
          const newToken = await generateCsrfToken();
          setToken(newToken);
        }
      } catch (error) {
        prodConsole.error('Failed to initialise CSRF token:', error);
      } finally {
        setIsLoading(false);
      }
    };
    void initToken(); // initToken catches its own errors, so it cannot reject unhandled
  }, []);

  const refreshToken = async () => {
    const newToken = await generateCsrfToken();
    setToken(newToken);
    return newToken;
  };

  const validate = async (tokenToValidate: string) => {
    return await validateCsrfToken(tokenToValidate);
  };

  return { token, isLoading, refreshToken, validate };
}
