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
 *
 * AND THE UNIT IS ASKED FOR, NOT ASSUMED. The first version of this rewrite
 * declared `RATE_QUOTE_CURRENCY = "USD"` on the client while
 * PlatformRevenueFxService looks up `X -> KES`, so every rate an operator typed
 * landed in a pair nothing queries and every non-KES tenant stayed EXCLUDED
 * from the platform revenue total — visible only as a server WARN. The quote
 * currency now comes from `GET /currency-rates/reporting-currency`, and with no
 * answer the page saves nothing rather than writing into a guess.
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
  fetchReportingCurrency,
  saveCurrencyRate,
} from "@/lib/api/platform/currency-rates";
import { CURRENCY_CATALOG, LANGUAGE_CATALOG } from "./currency-catalog";
import { planRateEdits } from "./currency-rate-edits";

/**
 * Which currencies the platform accepts, and which is the default. The RATE is
 * deliberately NOT here: it lives in `currency_rates`.
 */
interface CodeToggleSetting {
  code: string;
  is_enabled: boolean;
}

const ratesKey = (quote: string) => ["platform", "currency-rates", quote];

export default function CurrencyLocalizationSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: savedCurrencies, isLoading: loadingCurrencies, error: currenciesError, refetch: refetchCurrencies } =
    usePlatformSettingsValue<CodeToggleSetting[]>("currencies");
  const { data: savedLanguages, isLoading: loadingLanguages, error: languagesError, refetch: refetchLanguages } =
    usePlatformSettingsValue<CodeToggleSetting[]>("languages");
  const { data: savedDefaultCurrency, isLoading: loadingDefaultCurrency, error: defaultCurrencyError, refetch: refetchDefaultCurrency } =
    usePlatformSettingsValue<string>("default_currency");
  const { data: savedDefaultLanguage, isLoading: loadingDefaultLanguage, error: defaultLanguageError, refetch: refetchDefaultLanguage } =
    usePlatformSettingsValue<string>("default_language");
  const saveMutation = useSavePlatformSettingsValue();

  // The unit rates are quoted INTO comes from the backend. Restating it here
  // is what wrote every operator-entered rate into a pair the platform never
  // queries; there is one source of truth and this asks for it.
  const {
    data: quoteCurrency,
    isLoading: quoteLoading,
    error: quoteError,
  } = useQuery({
    queryKey: ["platform", "reporting-currency"],
    queryFn: fetchReportingCurrency,
    staleTime: 60 * 60_000,
  });

  const {
    data: storedRates,
    isLoading: ratesLoading,
    error: ratesError,
  } = useQuery({
    queryKey: ratesKey(quoteCurrency ?? ""),
    // Never runs without a server-stated quote currency: guessing one is the
    // whole defect.
    enabled: !!quoteCurrency,
    queryFn: () => fetchLatestCurrencyRates(quoteCurrency as string),
  });

  const [enabledCodes, setEnabledCodes] = useState<Record<string, boolean>>({});
  const [enabledLanguages, setEnabledLanguages] = useState<Record<string, boolean>>({});
  const [rateDrafts, setRateDrafts] = useState<Record<string, string>>({});
  const [defaultCurrency, setDefaultCurrency] = useState("");
  const [defaultLanguage, setDefaultLanguage] = useState("");

  // Deliberately NOT gated on quoteLoading: only the rate column needs the
  // quote currency, and blocking the languages tab and the enablement toggles
  // behind an FX lookup would be a worse page. The rate inputs stay disabled
  // until it arrives, and the save path fails closed without it.
  const isLoading = loadingCurrencies || loadingLanguages || loadingDefaultCurrency || loadingDefaultLanguage;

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
      if (!quoteCurrency) {
        throw new Error('Platform reporting currency is unavailable');
      }
      for (const edit of edits) {
        await saveCurrencyRate({ ...edit, to: quoteCurrency });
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
    // Fail closed: with no server-stated quote currency there is no correct
    // pair to write into, so nothing is written.
    if (!quoteCurrency) {
      toast({
        title: "Exchange rates cannot be saved",
        description:
          "The platform reporting currency could not be read, so a rate would be stored against the wrong pair.",
        variant: "destructive",
      });
      return;
    }
    const { edits, invalid } = planRateEdits(rows, quoteCurrency);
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
        void queryClient.invalidateQueries({ queryKey: ratesKey(quoteCurrency) });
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

  // INV-TRUTH-001: failed settings reads may not become disabled toggles or
  // blank defaults; FX failures remain distinct in CurrenciesTabContent.
  const readError = currenciesError ?? languagesError ?? defaultCurrencyError ?? defaultLanguageError;
  if (readError) {
    return (
      <ErrorState
        error={readError}
        title="Failed to load"
        message="Please try again or contact support."
        retry={() => { void Promise.all([refetchCurrencies(), refetchLanguages(), refetchDefaultCurrency(), refetchDefaultLanguage()]); }}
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
              quoteCurrency={quoteCurrency ?? ""}
              defaultCurrency={defaultCurrency}
              ratesLoading={ratesLoading || quoteLoading}
              ratesError={ratesError ?? quoteError}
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
