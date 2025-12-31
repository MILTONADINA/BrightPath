import { useTranslation } from "react-i18next";
import PublicIcon from "@mui/icons-material/Public";
import { Button } from "@/components/ui/button";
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
          className="gap-3 sm:gap-2.5 md:gap-2 h-13 w-13 sm:h-11 sm:w-11 md:h-10 md:w-10 lg:h-auto lg:w-auto touch-manipulation min-h-[52px] sm:min-h-[44px] md:min-h-[40px] min-w-[52px] sm:min-w-[44px] md:min-w-[40px]"
        >
          <PublicIcon className="h-7 w-7 sm:h-6 sm:w-6 md:h-5 md:w-5 lg:h-4 lg:w-4" />
          <span className="hidden lg:inline text-lg sm:text-base md:text-sm">{currentLanguage.flag} {currentLanguage.name}</span>
          <span className="sr-only lg:hidden">{currentLanguage.flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="z-50 bg-popover min-w-[220px] sm:min-w-[200px] md:min-w-[180px] lg:min-w-[160px]">
        {languages.map((lang) => (
          <DropdownMenuItem
            key={lang.code}
            onClick={() => changeLanguage(lang.code)}
            className="cursor-pointer min-h-[60px] sm:min-h-[52px] md:min-h-[44px] lg:min-h-[36px] text-xl sm:text-lg md:text-base lg:text-sm touch-manipulation"
          >
            <span className="mr-4 sm:mr-3 md:mr-2.5 lg:mr-2 text-2xl sm:text-xl md:text-lg lg:text-base">{lang.flag}</span>
            {lang.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
