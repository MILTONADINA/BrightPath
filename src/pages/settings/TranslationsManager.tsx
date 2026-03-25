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
import Box from "@mui/material/Box";

interface Translation { id: string; translation_key: string; locale_code: string; translation_value: string; context?: string }

export default function TranslationsManager() {
  const { translations, isLoading, t } = useTranslations();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite', color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Translations" description="Manage multi-language content" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Translations</CardTitle>
            <TranslateIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedTranslations.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Languages</CardTitle>
            <LanguageIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{locales.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Keys</CardTitle>
            <TranslateIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{keys.length}</Box></CardContent>
        </Card>
      </Box>

      <Card>
        <CardHeader><CardTitle>Translations</CardTitle><CardDescription>{typedTranslations.length} entries</CardDescription></CardHeader>
        <CardContent>
          {typedTranslations.length > 0 ? (
            <Table>
              <TableHeader><TableRow><TableHead>Key</TableHead><TableHead sx={{ textAlign: 'center' }}>Locale</TableHead><TableHead>Value</TableHead><TableHead>Context</TableHead></TableRow></TableHeader>
              <TableBody>
                {typedTranslations.slice(0, 20).map((t_item) => (
                  <TableRow key={t_item.id}>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{t_item.translation_key}</TableCell>
                    <TableCell sx={{ textAlign: 'center' }}><Badge className={localeColors[t_item.locale_code] || ""}>{t_item.locale_code.toUpperCase()}</Badge></TableCell>
                    <TableCell sx={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t_item.translation_value}</TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{t_item.context || "-"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (<Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}><TranslateIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} /><p>No translations</p></Box>)}
        </CardContent>
      </Card>
    </Box>
  );
}
