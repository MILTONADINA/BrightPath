import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface ValidationRules {
  student_id_format?: {
    type: string;
    length: number;
    label: string;
  };
  employee_number_format?: {
    type: string;
    min_length: number;
    max_length: number;
    label: string;
  };
  admission_number_format?: {
    type: string;
    min_length: number;
    max_length: number;
    label: string;
  };
  password_rules?: {
    min_length: number;
    require_uppercase: boolean;
    require_number: boolean;
    require_symbol: boolean;
    label: string;
  };
  phone_format?: {
    type: string;
    format: string;
    label: string;
  };
  email_domain_validation?: {
    enabled: boolean;
    domains: string[];
    label: string;
  };
}

export function useValidationRules() {
  return useQuery({
    queryKey: ["validation-rules"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", "validation_rules")
        .single();

      if (error) throw error;
      return data.setting_value as ValidationRules;
    },
  });
}

export function useUpdateValidationRules() {
  return async (rules: ValidationRules) => {
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", (await supabase.auth.getUser()).data.user?.id)
      .single();

    if (!profile?.tenant_id) throw new Error("Tenant not found");

    const { error } = await supabase
      .from("system_settings")
      .upsert({
        setting_key: "validation_rules",
        setting_value: rules as any,
        tenant_id: profile.tenant_id,
      } as any);

    if (error) throw error;
  };
}
