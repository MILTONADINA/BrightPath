/**
 * Language Selector Component
 * Allows users to switch between supported languages
 */

import { Button } from "@/components/ui/button";
import CheckIcon from "@mui/icons-material/Check";
import PublicIcon from "@mui/icons-material/Public";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale } from "@/hooks/useLocale";

export function LanguageSelector() {
  const { supportedLocales, currentLocale, updatePreference, isUpdating } = useLocale();

  const handleLocaleChange = (localeCode: string) => {
    updatePreference({ locale_code: localeCode });
  };

  if (!supportedLocales || supportedLocales.length === 0) {
    return null;
  }

  const currentLocaleName = supportedLocales.find(l => l.locale_code === currentLocale)?.locale_name || 'English';

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          disabled={isUpdating}
          aria-label={`Change language. Current language: ${currentLocaleName}`}
          className="min-h-[44px] min-w-[44px] touch-manipulation"
        >
          <PublicIcon className="h-4 w-4 mr-2" aria-hidden="true" />
          <span className="sr-only md:not-sr-only">{currentLocaleName}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label="Language selection">
        {supportedLocales.map((locale) => (
          <DropdownMenuItem
            key={locale.id}
            onClick={() => handleLocaleChange(locale.locale_code)}
            className="flex items-center justify-between min-h-[44px] touch-manipulation"
            aria-selected={locale.locale_code === currentLocale}
          >
            <span>{locale.locale_name}</span>
            {locale.locale_code === currentLocale && (
              <CheckIcon className="h-4 w-4 ml-2" aria-hidden="true" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
