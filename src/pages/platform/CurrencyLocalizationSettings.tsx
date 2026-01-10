/**
 * Currency & Localization Settings
 * Platform Admin - Manage currencies, exchange rates, language packs
 */

import { useState, useEffect } from "react";
import { ErrorState } from "@/components/shared/ErrorState";
import CircularProgress from "@mui/material/CircularProgress";
import LanguageIcon from "@mui/icons-material/Language";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import TranslateIcon from "@mui/icons-material/Translate";
import RefreshIcon from "@mui/icons-material/Refresh";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/useToast";
import { DashboardLayout } from "@/components/DashboardLayout";
import {
  usePlatformSettingsValue,
  useSavePlatformSettingsValue,
} from "@/hooks/usePlatformSettings";
import { useTranslation } from "react-i18next";

interface Currency {
  code: string;
  name: string;
  symbol: string;
  rate_to_usd: number;
  is_enabled: boolean;
}

interface Language {
  code: string;
  name: string;
  native_name: string;
  is_enabled: boolean;
  completion_percent: number;
}

const DEFAULT_CURRENCIES: Currency[] = [
  { code: "KES", name: "Kenyan Shilling", symbol: "KSh", rate_to_usd: 153.50, is_enabled: true },
  { code: "UGX", name: "Ugandan Shilling", symbol: "USh", rate_to_usd: 3750.00, is_enabled: true },
  { code: "TZS", name: "Tanzanian Shilling", symbol: "TSh", rate_to_usd: 2510.00, is_enabled: true },
  { code: "NGN", name: "Nigerian Naira", symbol: "₦", rate_to_usd: 1550.00, is_enabled: true },
  { code: "GHS", name: "Ghanaian Cedi", symbol: "GH₵", rate_to_usd: 15.50, is_enabled: true },
  { code: "ZAR", name: "South African Rand", symbol: "R", rate_to_usd: 18.50, is_enabled: true },
  { code: "USD", name: "US Dollar", symbol: "$", rate_to_usd: 1.00, is_enabled: true },
  { code: "EUR", name: "Euro", symbol: "€", rate_to_usd: 0.92, is_enabled: false },
  { code: "GBP", name: "British Pound", symbol: "£", rate_to_usd: 0.79, is_enabled: false },
];

const DEFAULT_LANGUAGES: Language[] = [
  { code: "en", name: "English", native_name: "English", is_enabled: true, completion_percent: 100 },
  { code: "sw", name: "Swahili", native_name: "Kiswahili", is_enabled: true, completion_percent: 85 },
  { code: "fr", name: "French", native_name: "Français", is_enabled: true, completion_percent: 70 },
  { code: "pt", name: "Portuguese", native_name: "Português", is_enabled: false, completion_percent: 45 },
  { code: "ar", name: "Arabic", native_name: "العربية", is_enabled: false, completion_percent: 30 },
  { code: "am", name: "Amharic", native_name: "አማርኛ", is_enabled: false, completion_percent: 25 },
];

export default function CurrencyLocalizationSettings() {
  const { t } = useTranslation('pages');
  const { toast, error: toastError } = useToast();

  // Use hooks instead of inline Supabase calls
  const { data: savedCurrencies, isLoading: savedCurrenciesLoading, error: savedCurrenciesError } = usePlatformSettingsValue<Currency[]>("currencies");
  const { data: savedLanguages, isLoading: savedLanguagesLoading, error: savedLanguagesError } = usePlatformSettingsValue<Language[]>("languages");
  const { data: savedDefaultCurrency, error: savedDefaultCurrencyError } = usePlatformSettingsValue<string>("default_currency");
  const { data: savedDefaultLanguage, error: savedDefaultLanguageError } = usePlatformSettingsValue<string>("default_language");
  const saveMutation = useSavePlatformSettingsValue();

  const [currencies, setCurrencies] = useState<Currency[]>(DEFAULT_CURRENCIES);
  const [languages, setLanguages] = useState<Language[]>(DEFAULT_LANGUAGES);
  const [defaultCurrency, setDefaultCurrency] = useState("KES");
  const [defaultLanguage, setDefaultLanguage] = useState("en");

  const isLoading = loadingCurrencies || loadingLanguages;

  useEffect(() => {
    if (savedCurrencies) setCurrencies(savedCurrencies);
    if (savedLanguages) setLanguages(savedLanguages);
    if (savedDefaultCurrency) setDefaultCurrency(savedDefaultCurrency);
    if (savedDefaultLanguage) setDefaultLanguage(savedDefaultLanguage);
  }, [savedCurrencies, savedLanguages, savedDefaultCurrency, savedDefaultLanguage]);

  const handleSaveCurrencies = () => {
    saveMutation.mutate({ key: "currencies", value: currencies }, {
      onSuccess: () => {
        saveMutation.mutate({ key: "default_currency", value: defaultCurrency });
        toast({ title: "Currencies saved" });
      },
    });
  };

  const handleSaveLanguages = () => {
    saveMutation.mutate({ key: "languages", value: languages }, {
      onSuccess: () => {
        saveMutation.mutate({ key: "default_language", value: defaultLanguage });
        toast({ title: "Languages saved" });
      },
    });
  };

  const toggleCurrency = (code: string) => {
    setCurrencies(currencies.map(c => c.code === code ? { ...c, is_enabled: !c.is_enabled } : c));
  };

  const toggleLanguage = (code: string) => {
    setLanguages(languages.map(l => l.code === code ? { ...l, is_enabled: !l.is_enabled } : l));
  };

  const updateExchangeRate = (code: string, rate: number) => {
    setCurrencies(currencies.map(c => c.code === code ? { ...c, rate_to_usd: rate } : c));
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <CircularProgress className="h-8 w-8 animate-spin" />
        </div>
      </DashboardLayout>
    );
  }


  // Error state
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
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Currency & Localization</h1>
          <p className="text-muted-foreground">
            Manage supported currencies and languages
          </p>
        </div>

        <Tabs defaultValue="currencies" className="space-y-4">
          <TabsList>
            <TabsTrigger value="currencies" className="gap-2">
              <AttachMoneyIcon className="h-4 w-4" /> Currencies
            </TabsTrigger>
            <TabsTrigger value="languages" className="gap-2">
              <TranslateIcon className="h-4 w-4" /> Languages
            </TabsTrigger>
          </TabsList>

          {/* Currencies */}
          <TabsContent value="currencies">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Supported Currencies</CardTitle>
                    <CardDescription>Enable currencies and set exchange rates</CardDescription>
                  </div>
                  <Button onClick={() => saveCurrenciesMutation.mutate()} disabled={saveCurrenciesMutation.isPending}>
                    {saveCurrenciesMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
                    Save Changes
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <Label>Default Currency:</Label>
                    <select
                      value={defaultCurrency}
                      onChange={(e) => setDefaultCurrency(e.target.value)}
                      className="border rounded px-3 py-1"
                    >
                      {currencies.filter(c => c.is_enabled).map(c => (
                        <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                      ))}
                    </select>
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Currency</TableHead>
                        <TableHead>Symbol</TableHead>
                        <TableHead>Rate to USD</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Enabled</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {currencies.map((currency) => (
                        <TableRow key={currency.code}>
                          <TableCell>
                            <div>
                              <div className="font-medium">{currency.code}</div>
                              <div className="text-xs text-muted-foreground">{currency.name}</div>
                            </div>
                          </TableCell>
                          <TableCell className="text-xl">{currency.symbol}</TableCell>
                          <TableCell>
                            <Input
                              type="number"
                              step="0.01"
                              value={currency.rate_to_usd}
                              onChange={(e) => updateExchangeRate(currency.code, parseFloat(e.target.value) || 0)}
                              className="w-28"
                              disabled={currency.code === "USD"}
                            />
                          </TableCell>
                          <TableCell>
                            {defaultCurrency === currency.code && (
                              <Badge variant="default">Default</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Switch
                              checked={currency.is_enabled}
                              onCheckedChange={() => toggleCurrency(currency.code)}
                              disabled={defaultCurrency === currency.code}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Languages */}
          <TabsContent value="languages">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Supported Languages</CardTitle>
                    <CardDescription>Enable languages and view translation progress</CardDescription>
                  </div>
                  <Button onClick={() => saveLanguagesMutation.mutate()} disabled={saveLanguagesMutation.isPending}>
                    {saveLanguagesMutation.isPending ? <CircularProgress className="h-4 w-4 mr-2" /> : null}
                    Save Changes
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <Label>Default Language:</Label>
                    <select
                      value={defaultLanguage}
                      onChange={(e) => setDefaultLanguage(e.target.value)}
                      className="border rounded px-3 py-1"
                    >
                      {languages.filter(l => l.is_enabled).map(l => (
                        <option key={l.code} value={l.code}>{l.name} ({l.native_name})</option>
                      ))}
                    </select>
                  </div>

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Language</TableHead>
                        <TableHead>Native Name</TableHead>
                        <TableHead>Translation</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Enabled</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {languages.map((lang) => (
                        <TableRow key={lang.code}>
                          <TableCell>
                            <div className="font-medium">{lang.name}</div>
                          </TableCell>
                          <TableCell>{lang.native_name}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${lang.completion_percent === 100 ? "bg-green-500" : lang.completion_percent >= 70 ? "bg-yellow-500" : "bg-red-500"}`}
                                  style={{ width: `${lang.completion_percent}%` }}
                                />
                              </div>
                              <span className="text-sm">{lang.completion_percent}%</span>
                            </div>
                          </TableCell>
                          <TableCell>
                            {defaultLanguage === lang.code && (
                              <Badge variant="default">Default</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            <Switch
                              checked={lang.is_enabled}
                              onCheckedChange={() => toggleLanguage(lang.code)}
                              disabled={defaultLanguage === lang.code}
                            />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
