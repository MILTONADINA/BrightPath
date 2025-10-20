import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Globe } from "lucide-react";

const languages = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "sw", name: "Kiswahili", flag: "🇰🇪" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
];

export function LanguageSwitcher() {
  const { i18n } = useTranslation();

  const changeLanguage = (lng: string) => {
    i18n.changeLanguage(lng);
  };

  const currentLanguage = languages.find((lang) => lang.code === i18n.language) || languages[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="gap-2.5 sm:gap-2 h-11 w-11 sm:h-10 sm:w-10 md:h-auto md:w-auto touch-manipulation"
        >
          <Globe className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
          <span className="hidden md:inline text-base sm:text-sm">{currentLanguage.flag} {currentLanguage.name}</span>
          <span className="sr-only md:hidden">{currentLanguage.flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-50 bg-popover min-w-[200px] sm:min-w-[180px] md:min-w-[160px]">
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => changeLanguage(lang.code)}
            className="cursor-pointer min-h-[52px] sm:min-h-[44px] md:min-h-[36px] text-lg sm:text-base md:text-sm touch-manipulation"
          >
            <span className="mr-3 sm:mr-2.5 md:mr-2 text-xl sm:text-lg md:text-base">{lang.flag}</span>
            {lang.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
