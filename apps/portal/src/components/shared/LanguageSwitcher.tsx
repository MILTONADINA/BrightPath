import { useTranslation } from 'react-i18next';
import Box from "@mui/material/Box";
import PublicIcon from "@mui/icons-material/Public";
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { activateLanguage } from '@/i18n/config';

const languages = [
    { code: 'en', name: 'English', flag: '\u{1F1EC}\u{1F1E7}' },
    { code: 'sw', name: 'Kiswahili', flag: '\u{1F1F0}\u{1F1EA}' },
    { code: 'fr', name: 'Fran\u00e7ais', flag: '\u{1F1EB}\u{1F1F7}' },
    { code: 'ar', name: '\u0627\u0644\u0639\u0631\u0628\u064A\u0629', flag: '\u{1F1F8}\u{1F1E6}' },
];

export function LanguageSwitcher() {
    const { i18n } = useTranslation();
    const currentLanguage = languages.find(lang => lang.code === i18n.language) || languages[0];
    const changeLanguage = (langCode: string) => void activateLanguage(langCode);

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" sx={{ gap: 1 }}>
                    <PublicIcon sx={{ height: '1rem', width: '1rem' }} />
                    <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>{currentLanguage.name}</Box>
                    <Box component="span" sx={{ display: { md: 'none' } }}>{currentLanguage.flag}</Box>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {languages.map((language) => (
                    <DropdownMenuItem
                        key={language.code}
                        onClick={() => changeLanguage(language.code)}
                        sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer', bgcolor: i18n.language === language.code ? 'action.selected' : 'transparent' }}
                    >
                        <Box component="span" sx={{ fontSize: '1.125rem' }}>{language.flag}</Box>
                        <span>{language.name}</span>
                        {i18n.language === language.code && (
                            <Box component="span" sx={{ ml: 'auto', fontSize: '0.75rem', color: 'primary.main' }}>&#10003;</Box>
                        )}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
