/**
 * reCAPTCHA v3 integration for form protection
 * Invisible challenge that runs on form submit
 */

import { useEffect } from "react";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (
        siteKey: string,
        options: { action: string }
      ) => Promise<string>;
    };
  }
}

export function useRecaptcha() {
  const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_PUBLIC_KEY;
  useEffect(() => {
    if (!SITE_KEY) return;

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;
    script.async = true;
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []); /* eslint-disable-line react-hooks/exhaustive-deps */

  const executeRecaptcha = async (action: string): Promise<string | null> => {
    if (!SITE_KEY) {
      // Only warn in development - missing key is not critical
      if (import.meta.env.DEV) {
        import("@/lib/production-logger")
          .then(({ prodConsole }) => {
            prodConsole.warn("reCAPTCHA site key not configured");
          })
          .catch(() => {});
      }
      return null;
    }

    return new Promise((resolve) => {
      if (typeof window.grecaptcha === "undefined") {
        // Only warn in development
        if (import.meta.env.DEV) {
          import("@/lib/production-logger")
            .then(({ prodConsole }) => {
              prodConsole.warn("reCAPTCHA not loaded");
            })
            .catch(() => {});
        }
        resolve(null);
        return;
      }

      window.grecaptcha.ready(() => {
        window
          .grecaptcha!.execute(SITE_KEY, { action })
          .then((token: string) => resolve(token))
          .catch(() => resolve(null));
      });
    });
  };

  return { executeRecaptcha };
}
