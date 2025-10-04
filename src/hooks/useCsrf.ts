/**
 * CSRF protection hook
 */

import { useState, useEffect } from 'react';
import { generateCsrfToken, getCsrfToken, validateCsrfToken } from '@/lib/csrf';

export function useCsrf() {
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const initToken = async () => {
      const existingToken = await getCsrfToken();
      if (existingToken) {
        setToken(existingToken);
      } else {
        const newToken = await generateCsrfToken();
        setToken(newToken);
      }
      setIsLoading(false);
    };
    initToken();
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
