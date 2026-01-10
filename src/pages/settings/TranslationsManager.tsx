/**
 * Translations Manager
 * Manage multi-language translations
 */

import TranslateIcon from "@mui/icons-material/Translate";
import { ErrorState } from "@/components/shared/ErrorState";
import LanguageIcon from "@mui/icons-material/Language";
import AddIcon from "@mui/icons-material/Add";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useTranslations } from "@/hooks/useTranslations";
import { useTranslation } from "react-i18next";

interface Translation { id: string; translation_key: string; locale_code: string; translation_value: string; context?: string }

export default function TranslationsManager() {
  const { translations, isLoading, t } = useTranslations();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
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
  const typedTranslations = (translations || []) as Translation[];
  const locales = [...new Set(typedTranslations.map(t => t.locale_code))];
  const keys = [...new Set(typedTranslations.map(t => t.translation_key))];

  const localeColors: Record<string, string> = { en: "bg-blue-100 text-blue-800", sw: "bg-green-100 text-green-800", fr: "bg-purple-100 text-purple-800", ar: "bg-yellow-100 text-yellow-800" };

  return (
    <div className="space-y-6">
      <PageHeader title="Translations" description="Manage multi-language content" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Translations</CardTitle>
            <TranslateIcon className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedTranslations.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Languages</CardTitle>
            <LanguageIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{locales.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Keys</CardTitle>
            <TranslateIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{keys.length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Translations</CardTitle><CardDescription>{typedTranslations.length} entries</CardDescription></CardHeader>
        <CardContent>
          {typedTranslations.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Key</TableHead><TableHead className="text-center">Locale</TableHead><TableHead>Value</TableHead><TableHead>Context</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTranslations.slice(0, 20).map((t_item) => (
                  <TableRow key={t_item.id}>
                    <TableCell className="font-mono text-sm">{t_item.translation_key}</TableCell>
                    <TableCell className="text-center"><Badge className={localeColors[t_item.locale_code] || ""}>{t_item.locale_code.toUpperCase()}</Badge></TableCell>
                    <TableCell className="max-w-[300px] truncate">{t_item.translation_value}</TableCell>
                    <TableCell className="text-muted-foreground">{t_item.context || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<div className="text-center py-12 text-muted-foreground"><TranslateIcon className="h-12 w-12 mx-auto mb-4 opacity-20" /><p>No translations</p></div>)}
        </CardContent>
      </Card>
    </div>
  );
}
