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
        .maybeSingle();

      if (error) throw error;
      if (!data) return {} as ValidationRules;
      return data.setting_value as ValidationRules;
    },
  });
}

export function useUpdateValidationRules() {
  return async (rules: ValidationRules) => {
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id")
      .eq("id", (await supabase.auth.getUser()).data.user?.id || '')
      .maybeSingle();

    if (!profile?.tenant_id) throw new Error("Tenant not found");

    // Convert to JSON-compatible format
    const jsonValue = JSON.parse(JSON.stringify(rules));

    // Check if setting exists
    const { data: existing } = await supabase
      .from("system_settings")
      .select("id")
      .eq("setting_key", "validation_rules")
      .eq("tenant_id", profile.tenant_id)
      .maybeSingle();

    if (existing) {
      // Update existing
      const { error } = await supabase
        .from("system_settings")
        .update({ setting_value: jsonValue })
        .eq("id", existing.id);
      if (error) throw error;
    } else {
      // Insert new
      const { error } = await supabase
        .from("system_settings")
        .insert([{
          setting_key: "validation_rules",
          setting_value: jsonValue,
          tenant_id: profile.tenant_id,
        }]);
      if (error) throw error;
    }
  };
}
