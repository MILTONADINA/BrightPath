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
    loadValue();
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
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.sessionStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      prodConsole.error(`Error reading sessionStorage key "${key}":`, error);
      return initialValue;
    }
  });

  const setValue = (value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      
      setStoredValue(valueToStore);
      window.sessionStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      prodConsole.error(`Error setting sessionStorage key "${key}":`, error);
    }
  };

  return [storedValue, setValue] as const;
}