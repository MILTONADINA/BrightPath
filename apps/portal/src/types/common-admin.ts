export interface TestAccount {
  id: string;
  tenant_id: string;
  email: string;
  role: string;
  status: string;
  expires_at: string | null;
  created_at: string;
  // Extended properties for seed results
  school?: string;
  name?: string;
  password?: string;
  totp_enabled?: boolean;
  otp_channels?: string[];
  admission_number?: string;
}

export interface SeedResult {
  success: boolean;
  entities?: Record<string, number>;
  error?: string;
  test_accounts?: Array<{
    school: string;
    role: string;
    name: string;
    email: string;
    password: string;
    totp_enabled?: boolean;
    otp_channels?: string[];
    admission_number?: string;
  }>;
}

export interface CountryPreset {
  id: string;
  name: string;
  currency: {
    code: string;
    symbol: string;
    name: string;
  };
  education: unknown;
  formats: unknown;
  messaging: unknown;
  created_at: string;
  updated_at: string;
}
