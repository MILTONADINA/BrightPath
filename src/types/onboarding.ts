import type React from "react";

export type OnboardingPersona = "school_admin" | "end_user";

export interface SkippedStep {
  step: string;
  reason: string;
  skipped_at: string;
}

export interface OnboardingState {
  id: string;
  tenant_id: string;
  user_id: string;
  persona: OnboardingPersona;
  current_step: number;
  total_steps: number;
  completed_steps: string[];
  skipped_steps: SkippedStep[];
  started_at: string;
  last_updated_at: string;
  completed_at: string | null;
  correlation_id: string;
  metadata: Record<string, unknown>;
}

export interface OnboardingStepConfig {
  id: string;
  name: string;
  description: string;
  skippable: boolean;
  skipReason?: string;
  component: React.ComponentType<OnboardingStepProps>;
}

export interface OnboardingStepProps {
  onNext: () => void;
  onSkip?: (reason: string) => void;
  onBack?: () => void;
  correlationId: string;
  stepNumber: number;
  totalSteps: number;
}

export const OWNER_ONBOARDING_STEPS: OnboardingStepConfig[] = [
  {
    id: "org_basics",
    name: "Organization Basics",
    description: "Set up your organization's basic information",
    skippable: false,
    component: null as React.ComponentType<OnboardingStepProps> | null, // Will be set in actual implementation
  },
  {
    id: "branding",
    name: "Branding",
    description: "Customize your organization's appearance",
    skippable: true,
    skipReason: "Using default branding",
    component: null as unknown,
  },
  {
    id: "group_config",
    name: "Group Configuration",
    description: "Configure your schools for accurate pricing",
    skippable: true,
    skipReason: "Will configure schools later",
    component: null as unknown,
  },
  {
    id: "billing",
    name: "Plans & Billing",
    description: "Select your plan and set up payment",
    skippable: true,
    skipReason: "Will set up billing later",
    component: null as unknown,
  },
  {
    id: "integrations",
    name: "Integrations",
    description: "Connect M-Pesa, SMS, WhatsApp, and Email",
    skippable: true,
    skipReason: "Will integrate later",
    component: null as unknown,
  },
  {
    id: "import",
    name: "Data Import",
    description: "Import students, staff, and courses",
    skippable: true,
    skipReason: "No bulk data to import",
    component: null as unknown,
  },
  {
    id: "roles",
    name: "Roles & Invites",
    description: "Set up permissions and invite team members",
    skippable: true,
    skipReason: "Will invite manually",
    component: null as unknown,
  },
  {
    id: "policies",
    name: "Policies & Defaults",
    description: "Configure grading, fees, and attendance",
    skippable: true,
    skipReason: "Using system defaults",
    component: null as unknown,
  },
  {
    id: "templates",
    name: "Communication Templates",
    description: "Set up SMS, WhatsApp, and Email templates",
    skippable: true,
    skipReason: "Will customize later",
    component: null as unknown,
  },
];

export const END_USER_ONBOARDING_STEPS: OnboardingStepConfig[] = [
  {
    id: "activation",
    name: "Activation",
    description: "Verify your account",
    skippable: false,
    component: null as unknown,
  },
  {
    id: "identity",
    name: "Identity",
    description: "Set up password and MFA",
    skippable: false,
    component: null as unknown,
  },
  {
    id: "profile",
    name: "Profile Basics",
    description: "Complete your profile information",
    skippable: false,
    component: null as unknown,
  },
  {
    id: "consent",
    name: "Consent",
    description: "Review and accept policies",
    skippable: false,
    component: null as unknown,
  },
  {
    id: "preferences",
    name: "Preferences",
    description: "Set notification and accessibility preferences",
    skippable: true,
    skipReason: "Using defaults",
    component: null as unknown,
  },
  {
    id: "tour",
    name: "Tour",
    description: "Learn how to use the platform",
    skippable: true,
    skipReason: "Already familiar",
    component: null as unknown,
  },
];
