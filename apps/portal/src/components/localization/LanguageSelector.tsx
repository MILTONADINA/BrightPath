/**
 * Language Selector Component
 * Allows users to switch between supported languages
 */

import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import CheckIcon from "@mui/icons-material/Check";
import PublicIcon from "@mui/icons-material/Public";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale } from "@/hooks/useLocale";

export function LanguageSelector() {
  const {
    supportedLocales, currentLocale, updatePreference, isUpdating,
    isLoading, error, retry,
  } = useLocale();

  const handleLocaleChange = (localeCode: string) => {
    updatePreference({ locale_code: localeCode });
  };

  if (isLoading) {
    return (
      <Button variant="ghost" size="sm" disabled aria-label="Loading language preference">
        <PublicIcon sx={{ fontSize: 16 }} aria-hidden="true" />
      </Button>
    );
  }

  if (error) {
    return (
      <Button
        variant="ghost"
        size="sm"
        onClick={retry}
        aria-label="Language preference unavailable. Retry"
        title="Language preference unavailable — retry"
      >
        <RefreshIcon sx={{ fontSize: 16, mr: 1 }} aria-hidden="true" />
        Unavailable
      </Button>
    );
  }

  if (supportedLocales.length === 0) {
    return null;
  }

  const currentLocaleName = supportedLocales.find(l => l.locale_code === currentLocale)?.locale_name || 'Not set';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={isUpdating}
          aria-label={`Change language. Current language: ${currentLocaleName}`}
           sx={{ minHeight: '44px', minWidth: '44px' }}
        >
          <PublicIcon sx={{ fontSize: 16, mr: 1 }} aria-hidden="true" />
          <Box
            component="span"
            sx={{
              position: { xs: 'absolute', md: 'static' },
              width: { xs: '1px', md: 'auto' },
              height: { xs: '1px', md: 'auto' },
              p: { xs: 0, md: undefined },
              m: { xs: '-1px', md: 0 },
              overflow: { xs: 'hidden', md: 'visible' },
              clip: { xs: 'rect(0,0,0,0)', md: 'auto' },
              whiteSpace: { xs: 'nowrap', md: 'normal' },
              border: 0,
            }}
          >
            {currentLocaleName}
          </Box>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Language selection">
        {supportedLocales.map((locale) => (
          <DropdownMenuItem
            key={locale.id}
            onClick={() => handleLocaleChange(locale.locale_code)}
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}
            aria-selected={locale.locale_code === currentLocale}
          >
            <Box component="span">{locale.locale_name}</Box>
            {locale.locale_code === currentLocale && (
              <CheckIcon sx={{ fontSize: 16, ml: 1 }} aria-hidden="true" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
