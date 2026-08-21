/**
 * Currency & Localization Settings
 * Platform Admin — enable currencies/languages and record FX reference rates.
 *
 * WHAT THIS PAGE USED TO DO. `DEFAULT_CURRENCIES` seeded nine hand-typed
 * exchange rates (KES 153.50, UGX 3750.00, NGN 1550.00, …) straight into
 * component state, and `DEFAULT_LANGUAGES` seeded five invented translation
 * percentages (85 / 70 / 45 / 30 / 25). The effect that loads saved settings
 * only overwrites on a TRUTHY value, and the settings reader returns null for
 * an unset key — so on a fresh platform those literals survived, were rendered
 * as "Rate to USD" and as coloured translation-progress bars, and "Save
 * Changes" persisted them as if an operator had entered them.
 *
 * WHAT IT DOES NOW. Rates are read from and written to `currency_rates` — the
 * SAME table PlatformRevenueFxService converts every tenant's revenue with, so
 * there is one number rather than two — and a pair with no stored row shows
 * "Not set". The catalog contributes only ISO facts (code, name, symbol); it
 * carries no number at all. Translation percentages are gone: nothing measured
 * them.
 */

import { useState, useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import TranslateIcon from "@mui/icons-material/Translate";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";

import Box from "@mui/material/Box";
import { LanguagesTabContent } from "./LanguagesTabContent";
import { CurrenciesTabContent, type CurrencyRow } from "./CurrenciesTabContent";
import {
  fetchLatestCurrencyRates,
  saveCurrencyRate,
} from "@/lib/api/platform/currency-rates";
import {
  CURRENCY_CATALOG,
  LANGUAGE_CATALOG,
  RATE_QUOTE_CURRENCY,
} from "./currency-catalog";
import { planRateEdits } from "./currency-rate-edits";

/**
 * Which currencies the platform accepts, and which is the default. The RATE is
 * deliberately NOT here: it lives in `currency_rates`.
 */
interface CodeToggleSetting {
  code: string;
  is_enabled: boolean;
}

const RATES_KEY = ["platform", "currency-rates", RATE_QUOTE_CURRENCY];

export default function CurrencyLocalizationSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: savedCurrencies, isLoading: loadingCurrencies } =
    usePlatformSettingsValue<CodeToggleSetting[]>("currencies");
  const { data: savedLanguages, isLoading: loadingLanguages } =
    usePlatformSettingsValue<CodeToggleSetting[]>("languages");
  const { data: savedDefaultCurrency } =
    usePlatformSettingsValue<string>("default_currency");
  const { data: savedDefaultLanguage, error } =
    usePlatformSettingsValue<string>("default_language");
  const saveMutation = useSavePlatformSettingsValue();

  const {
    data: storedRates,
    isLoading: ratesLoading,
    error: ratesError,
  } = useQuery({
    queryKey: RATES_KEY,
    queryFn: () => fetchLatestCurrencyRates(RATE_QUOTE_CURRENCY),
  });

  const [enabledCodes, setEnabledCodes] = useState<Record<string, boolean>>({});
  const [enabledLanguages, setEnabledLanguages] = useState<Record<string, boolean>>({});
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [defaultCurrency, setDefaultCurrency] = useState("");
  const [defaultLanguage, setDefaultLanguage] = useState("");

  const isLoading = loadingCurrencies || loadingLanguages;

  useEffect(() => {
    const toMap = (rows: CodeToggleSetting[]) =>
      Object.fromEntries(rows.map((r) => [r.code, !!r.is_enabled]));
    if (savedCurrencies) setEnabledCodes(toMap(savedCurrencies));
    if (savedLanguages) setEnabledLanguages(toMap(savedLanguages));
    if (savedDefaultCurrency) setDefaultCurrency(savedDefaultCurrency);
    if (savedDefaultLanguage) setDefaultLanguage(savedDefaultLanguage);
  }, [savedCurrencies, savedLanguages, savedDefaultCurrency, savedDefaultLanguage]);

  // Seed the editable rate fields from what is actually STORED. A pair with no
  // row seeds to "" and renders "Not set" — never to a plausible number.
  useEffect(() => {
    if (!storedRates) return;
    setRateDrafts(Object.fromEntries(storedRates.map((r) => [r.from, r.rate])));
  }, [storedRates]);

  const rows: CurrencyRow[] = useMemo(() => {
    const stored = new Map((storedRates ?? []).map((r) => [r.from, r]));
    return CURRENCY_CATALOG.map((entry) => {
      const row = stored.get(entry.code);
      return {
        ...entry,
        is_enabled: enabledCodes[entry.code] ?? false,
        rate: row?.rate ?? null,
        effective_date: row?.effective_date ?? null,
        draft: rateDrafts[entry.code] ?? "",
      };
    });
  }, [storedRates, enabledCodes, rateDrafts]);

  const rateMutation = useMutation({
    mutationFn: async (edits: Array<{ from: string; rate: string }>) => {
      for (const edit of edits) {
        await saveCurrencyRate({ ...edit, to: RATE_QUOTE_CURRENCY });
      }
    },
  });

  const persistToggles = (key: string, defaultKey: string, catalog: readonly { code: string }[], enabled: Record<string, boolean>, defaultValue: string, title: string) => {
    saveMutation.mutate(
      {
        key,
        value: catalog.map((c) => ({ code: c.code, is_enabled: enabled[c.code] ?? false })),
      },
      {
        onSuccess: () => {
          if (defaultValue) saveMutation.mutate({ key: defaultKey, value: defaultValue });
          toast({ title });
        },
      },
    );
  };

  const handleSaveCurrencies = () => {
    const { edits, invalid } = planRateEdits(rows, RATE_QUOTE_CURRENCY);
    if (invalid.length > 0) {
      toast({
        title: "Invalid exchange rate",
        description: `${invalid[0]} must be a positive number with at most 6 decimal places.`,
        variant: "destructive",
      });
      return;
    }
    rateMutation.mutate(edits, {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: RATES_KEY });
        persistToggles("currencies", "default_currency", CURRENCY_CATALOG, enabledCodes, defaultCurrency, "Currencies saved");
      },
      onError: (err: unknown) => {
        toast({
          title: "Exchange rates not saved",
          description: err instanceof Error ? err.message : String(err),
          variant: "destructive",
        });
      },
    });
  };

  const handleSaveLanguages = () =>
    persistToggles("languages", "default_language", LANGUAGE_CATALOG, enabledLanguages, defaultLanguage, "Languages saved");

  const languages = LANGUAGE_CATALOG.map((l) => ({
    ...l,
    is_enabled: enabledLanguages[l.code] ?? false,
  }));

  if (isLoading) {
    return (
      <DashboardLayout>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}>
          <CircularProgress size={32} />
        </Box>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div>
          <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Currency &amp; Localization</Box>
          <Box component="p" sx={{ color: 'text.secondary' }}>
            Manage supported currencies and languages
          </Box>
        </div>

        <Tabs defaultValue="currencies" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <TabsList>
            <TabsTrigger value="currencies" sx={{ gap: 1 }}>
              <AttachMoneyIcon sx={{ height: 16, width: 16 }} /> Currencies
            </TabsTrigger>
            <TabsTrigger value="languages" sx={{ gap: 1 }}>
              <TranslateIcon sx={{ height: 16, width: 16 }} /> Languages
            </TabsTrigger>
          </TabsList>

          <TabsContent value="currencies">
            <CurrenciesTabContent
              rows={rows}
              defaultCurrency={defaultCurrency}
              ratesLoading={ratesLoading}
              ratesError={ratesError}
              isSaving={saveMutation.isPending || rateMutation.isPending}
              onDefaultCurrencyChange={setDefaultCurrency}
              onToggle={(code) =>
                setEnabledCodes((prev) => ({ ...prev, [code]: !prev[code] }))
              }
              onRateDraftChange={(code, value) =>
                setRateDrafts((prev) => ({ ...prev, [code]: value }))
              }
              onSave={handleSaveCurrencies}
            />
          </TabsContent>

          <TabsContent value="languages">
            <LanguagesTabContent
              languages={languages}
              defaultLanguage={defaultLanguage}
              onDefaultLanguageChange={setDefaultLanguage}
              onToggleLanguage={(code) =>
                setEnabledLanguages((prev) => ({ ...prev, [code]: !prev[code] }))
              }
              onSave={handleSaveLanguages}
              isSaving={saveMutation.isPending}
            />
          </TabsContent>
        </Tabs>
      </Box>
    </DashboardLayout>
  );
}
