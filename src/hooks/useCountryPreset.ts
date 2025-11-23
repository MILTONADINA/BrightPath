import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

interface CountryPreset {
  id: string;
  name: string;
  currency: unknown;
  education: unknown;
  formats: unknown;
  messaging: unknown;
}

interface TenantWithCountryPreset {
  country_preset_id: string | null;
}

export function useCountryPreset(tenantId?: string) {
  const [preset, setPreset] = useState<CountryPreset | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();

  const loadCountryPreset = useCallback(async () => {
    try {
      // Get tenant's country preset
      const { data: tenant, error: tenantError } = await supabase
        .from('tenants')
        .select('country_preset_id')
        .eq('id', tenantId || '')
        .maybeSingle();

      if (tenantError) throw tenantError;

      const typedTenant = tenant as TenantWithCountryPreset | null;
      if (!typedTenant?.country_preset_id) {
        setIsLoading(false);
        return;
      }

      // Get country preset details
      const { data: presetData, error: presetError } = await supabase
        .from('country_presets')
        .select(`
          id,
          name,
          currency,
          education,
          formats,
          messaging,
          created_at,
          updated_at
        `)
        .eq('id', typedTenant.country_preset_id)
        .maybeSingle();

      if (presetError) throw presetError;
      if (!presetData) {
        import('@/lib/production-logger').then(({ prodConsole }) => {
          prodConsole.warn('Country preset not found for tenant');
        });
        return;
      }
      setPreset(presetData);
    } catch (error: unknown) {
      import('@/lib/production-logger').then(({ prodConsole }) => {
        prodConsole.error('Error loading country preset:', error);
      });
      toast({
        title: "Error loading country settings",
        description: (error as any)?.message || String(error),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  }, [tenantId, toast]);

  useEffect(() => {
    if (!tenantId) {
      setIsLoading(false);
      return;
    }

    loadCountryPreset();
  }, [tenantId, loadCountryPreset]);

  const formatCurrency = (amount: number): string => {
    if (!preset?.currency) return amount.toString();

    const currency = preset.currency as any;
    const formatted = amount.toLocaleString();

    return currency.position === 'before'
      ? `${currency.symbol} ${formatted}`
      : `${formatted} ${currency.symbol}`;
  };

  const formatPhone = (phone: string): string => {
    if (!(preset as any)?.formats?.phone?.mask) return phone;
    // Simple masking - could be enhanced
    return phone;
  };

  const formatDate = (date: Date | string): string => {
    if (!(preset as any)?.formats?.date) return new Date(date).toLocaleDateString();

    const d = new Date(date);
    const format = (preset as any).formats.date;

    // Simple format conversion
    if (format === 'DD/MM/YYYY') {
      return d.toLocaleDateString('en-GB');
    } else if (format === 'MM/DD/YYYY') {
      return d.toLocaleDateString('en-US');
    }

    return d.toLocaleDateString();
  };

  const getGradeScales = () => {
    const education = preset?.education as any || {};
    return education.gradeScales || [];
  };

  const getEducationLevels = () => {
    const education = preset?.education as any || {};
    return education.levels || [];
  };

  const getExamBoards = () => {
    const education = preset?.education as any || {};
    return education.examBoards || [];
  };

  return {
    preset,
    isLoading,
    formatCurrency,
    formatPhone,
    formatDate,
    getGradeScales,
    getEducationLevels,
    getExamBoards,
    reload: loadCountryPreset
  };
}
