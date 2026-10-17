import { useTranslation } from "react-i18next";
import PublicIcon from "@mui/icons-material/Public";
import { Button } from "@/components/ui/button";
import { Box } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import { activateLanguage } from "@/i18n/config";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const languages = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "sw", name: "Kiswahili", flag: "🇰🇪" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const changeLanguage = (lng: string) => void activateLanguage(lng);

  const currentLanguage = languages.find((lang) => lang.code === i18n.language) || languages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
           sx={{ gap: { md: 1 }, height: { lg: 'auto' }, width: { lg: 'auto' }, minHeight: { md: '40px' }, minWidth: { md: '40px' } }}
        >
          <PublicIcon sx={{ height: { lg: 16 }, width: { lg: 16 } }} />
          <Box component="span" sx={{ display: { lg: 'inline' }, fontSize: { md: '0.875rem' } }}>{currentLanguage.flag} {currentLanguage.name}</Box>
          <Box component="span" sx={{ ...visuallyHidden, display: { lg: 'none' } }}>{currentLanguage.flag}</Box>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sx={{ zIndex: 50, minWidth: { lg: '160px' }, bgcolor: 'background.paper' }}>
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => changeLanguage(lang.code)}
             sx={{ cursor: 'pointer', minHeight: { lg: '36px' }, fontSize: { lg: '0.875rem' } }}
          >
            <Box component="span" sx={{ mr: { lg: 1 }, fontSize: { lg: '1rem' } }}>{lang.flag}</Box>
            {lang.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
