/**
 * reCAPTCHA v3 integration for form protection
 * Invisible challenge that runs on form submit
 */

import { useEffect } from "react";

const SITE_KEY = import.meta.env.VITE_RECAPTCHA_SITE_KEY;

export function useRecaptcha() {
  useEffect(() => {
    if (!SITE_KEY) return;

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;
    script.async = true;
    document.head.appendChild(script);

    return () => {
      document.head.removeChild(script);
    };
  }, []);

  const executeRecaptcha = async (action: string): Promise<string | null> => {
    if (!SITE_KEY) {
      console.warn("reCAPTCHA site key not configured");
      return null;
    }

    return new Promise((resolve) => {
      if (typeof (window as unknown).grecaptcha === "undefined") {
        console.warn("reCAPTCHA not loaded");
        resolve(null);
        return;
      }

      (window as unknown).grecaptcha.ready(() => {
        (window as unknown).grecaptcha
          .execute(SITE_KEY, { action })
          .then((token: string) => resolve(token))
          .catch(() => resolve(null));
      });
    });
  };

  return { executeRecaptcha };
}
