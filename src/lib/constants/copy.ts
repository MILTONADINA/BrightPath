/**
 * Centralized Copy Dictionary
 * Standardized terminology for consistent UX across the application
 */

import { prodConsole } from "@/lib/production-logger";

export const COPY = {
  // Auth Actions
  auth: {
    signIn: "Sign in",
    signUp: "Sign up",
    createAccount: "Create account",
    logOut: "Sign out",
    forgotPassword: "Forgot password?",
    resetPassword: "Reset Password",
    changePassword: "Change Password",
    emailOrUsername: "Email or username",
    password: "Password",
    confirmPassword: "Confirm Password",
  },

  // Form Actions
  actions: {
    save: "Save",
    submit: "Submit",
    cancel: "Cancel",
    continue: "Continue",
    back: "Back",
    next: "Next",
    skip: "Skip",
    undo: "Undo",
    close: "Close",
    delete: "Delete",
    edit: "Edit",
    create: "Create",
    update: "Update",
    remove: "Remove",
    add: "Add",
    search: "Search",
    filter: "Filter",
    clear: "Clear",
    apply: "Apply",
    reset: "Reset",
    retry: "Retry",
    confirm: "Confirm",
    discard: "Discard",
  },

  // Error Messages
  errors: {
    required: "This field is required",
    invalidEmail: "Please enter a valid email address",
    invalidPhone: "Please enter a valid phone number",
    passwordTooShort: "Password must be at least 8 characters",
    passwordsDontMatch: "Passwords don't match",
    invalidCredentials: "Invalid email/username or password",
    networkError: "Network error. Please check your connection and try again.",
    serverError: "Something went wrong. Please try again later.",
    notFound: "The requested resource was not found",
    unauthorized: "You don't have permission to access this resource",
    sessionExpired: "Your session has expired. Please sign in again.",
    generic: "An error occurred. Please try again.",
  },

  // Success Messages
  success: {
    saved: "Saved successfully",
    created: "Created successfully",
    updated: "Updated successfully",
    deleted: "Deleted successfully",
    sent: "Sent successfully",
    submitted: "Submitted successfully",
  },

  // Loading States
  loading: {
    loading: "Loading...",
    saving: "Saving...",
    submitting: "Submitting...",
    processing: "Processing...",
    pleaseWait: "Please wait...",
  },

  // Empty States
  empty: {
    noData: "No data available",
    noResults: "No results found",
    noItems: "No items to display",
    createFirst: "Create your first item to get started",
  },

  // Navigation
  nav: {
    home: "Home",
    dashboard: "Dashboard",
    settings: "Settings",
    profile: "Profile",
    notifications: "Notifications",
  },

  // Onboarding
  onboarding: {
    welcome: "Welcome",
    step: "Step",
    of: "of",
    complete: "Complete",
    nextStep: "Next Step",
    previousStep: "Previous Step",
    skipStep: "Skip this step",
    progressSaved: "Your progress is saved automatically",
  },
} as const;

// Helper function to get nested copy value
export function getCopy(path: string): string {
  const keys = path.split(".");
  let value: unknown = COPY;
  for (const key of keys) {
    if (typeof value === 'object' && value !== null && key in value) {
      value = (value as Record<string, unknown>)[key];
    } else {
      // Only warn in development - missing copy keys shouldn't break production
      if (import.meta.env.DEV) {
        prodConsole.warn(`[COPY] Missing key: ${path}`);
      }
      return path;
    }
  }
  return typeof value === "string" ? value : path;
}

