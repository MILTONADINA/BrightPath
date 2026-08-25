import Box from "@mui/material/Box";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import BusinessIcon from "@mui/icons-material/Business";
import InfoIcon from "@mui/icons-material/Info";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AFRICAN_CURRENCIES } from "@/lib/constants/countries";
import type { FieldErrors, UseFormRegisterReturn } from "react-hook-form";

interface GroupCountStepProps {
  numberOfSchoolsRegister: UseFormRegisterReturn<"numberOfSchools">;
  currency: string;
  defaultCurrency: string;
  errors: FieldErrors<{ numberOfSchools: number; currency: string }>;
  onCurrencyChange: (value: string) => void;
  onContinue: () => void;
  onSkip?: (reason: string) => void;
}

export function GroupCountStep({
  numberOfSchoolsRegister,
  currency,
  defaultCurrency,
  errors,
  onCurrencyChange,
  onContinue,
  onSkip,
}: GroupCountStepProps) {
  return (
    <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
      <CardHeader>
        <Box sx={{ mx: 'auto', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1, bgcolor: 'action.selected' }}>
          <BusinessIcon sx={{ height: 24, width: 24, color: 'primary.main' }} />
        </Box>
        <CardTitle>Configure Your School Group</CardTitle>
        <CardDescription>
          Let's set up your group of schools and payment preferences
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="numberOfSchools">
              Number of schools in your group *
            </Label>
            <Input
              id="numberOfSchools"
              type="number"
              min="1"
              max="50"
              {...numberOfSchoolsRegister}
              placeholder="e.g., 5"
            />
            {errors.numberOfSchools && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.numberOfSchools.message}
              </Box>
            )}
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Payment currency *</Label>
            <Select value={currency} onValueChange={onCurrencyChange}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AFRICAN_CURRENCIES.map((currencyItem) => (
                  <SelectItem key={currencyItem.code} value={currencyItem.code}>
                    {currencyItem.code} - {currencyItem.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {defaultCurrency
                ? `Default: ${defaultCurrency} (from your signup). You can change this if needed.`
                : "Your saved currency could not be loaded. Select and confirm one to continue."}
            </Box>
            {errors.currency && (
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                {errors.currency.message}
              </Box>
            )}
          </Box>
        </Box>

        <Card sx={{ bgcolor: 'action.hover' }}>
          <CardContent sx={{ pt: 3 }}>
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <InfoIcon sx={{ height: 20, width: 20, color: 'text.secondary', flexShrink: 0, mt: 0.25 }} />
              <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                <p>
                  You'll provide details for each school in the next step,
                  including school name, level, country, and principal information.
                </p>
              </Box>
            </Box>
          </CardContent>
        </Card>

        <Box sx={{ display: 'flex', gap: 1.5, pt: 2 }}>
          {onSkip && (
            <Button
              type="button"
              variant="outline"
              onClick={() => onSkip("Will configure schools later")}
            >
              Skip for Now
            </Button>
          )}
          <Button type="button" onClick={onContinue} sx={{ flex: 1 }}>
            Continue to School Details
            <ArrowForwardIcon sx={{ ml: 1, height: 16, width: 16 }} />
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
