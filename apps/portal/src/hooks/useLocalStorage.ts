import { useState, useEffect } from "react";
import { prodConsole } from "@/lib/production-logger";
import { secureStorage } from "@/lib/secure-storage";

export function useLocalStorage<T>(key: string, initialValue: T) {
  // Get from secureStorage or use initial value
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isLoading, setIsLoading] = useState(true);

  // Load initial value from secure storage
  useEffect(() => {
    const loadValue = async () => {
      try {
        const item = await secureStorage.getItem<T>(key);
        if (item !== null) {
          setStoredValue(item);
        }
      } catch (error) {
        prodConsole.error(`Error reading secure storage key "${key}":`, error);
      } finally {
        setIsLoading(false);
      }
    };
    void loadValue(); // loadValue catches its own errors, so it cannot reject unhandled
  }, [key]);

  // Return a wrapped version of useState's setter function that
  // persists the new value to secure storage
  const setValue = async (value: T | ((val: T) => T)) => {
    try {
      // Allow value to be a function so we have same API as useState
      const valueToStore = value instanceof Function ? value(storedValue) : value;

      setStoredValue(valueToStore);

      // Save to secure storage
      await secureStorage.setItem(key, valueToStore);
    } catch (error) {
      prodConsole.error(`Error setting secure storage key "${key}":`, error);
    }
  };

  return [storedValue, setValue, isLoading] as const;
}

export function useSessionStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const loadValue = async () => {
      try {
        const item = await secureStorage.getItem<T>(`session_${key}`);
        if (item !== null) {
          setStoredValue(item);
        }
      } catch (error) {
        prodConsole.error(`Error reading secure session storage key "${key}":`, error);
      } finally {
        setIsLoading(false);
      }
    };
    void loadValue(); // loadValue catches its own errors, so it cannot reject unhandled
  }, [key]);

  const setValue = async (value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      // 8 hour TTL for session data
      await secureStorage.setItem(`session_${key}`, valueToStore, 480);
    } catch (error) {
      prodConsole.error(`Error setting secure session storage key "${key}":`, error);
    }
  };

  return [storedValue, setValue, isLoading] as const;
}