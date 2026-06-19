/**
 * Plan Selection - Custom Plan Card
 */

import CheckIcon from "@mui/icons-material/Check";
import { onActivate } from "@/lib/a11y/activate";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "react-i18next";
import Box from "@mui/material/Box";

interface CustomPlanCardProps {
  isSelected: boolean;
  onSelect: () => void;
}

export function CustomPlanCard({ isSelected, onSelect }: CustomPlanCardProps) {
  const { t } = useTranslation('onboarding');

  return (
    <Card
      sx={{
        cursor: 'pointer',
        transition: 'box-shadow 0.2s, transform 0.2s',
        height: { xs: 400, sm: 380, md: 360 },
        display: 'flex',
        flexDirection: 'column',
        outline: isSelected ? '2px solid' : 'none',
        outlineColor: 'primary.main',
        boxShadow: isSelected ? 4 : 1,
        transform: isSelected ? 'scale(1.02)' : 'none',
        '&:hover': { boxShadow: 3, transform: isSelected ? 'scale(1.02)' : 'scale(1.01)' },
      }}
      onClick={onSelect} role="button" tabIndex={0} onKeyDown={onActivate(() => onSelect())}>
      <CardHeader sx={{ pb: { md: 1 }, flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
          <CardTitle sx={{ color: 'primary.main', fontSize: { md: '0.875rem' } }}>
            {t('plans_custom_title', "Build Custom Plan")}
          </CardTitle>
          {isSelected && (
            <Box sx={{ height: 24, width: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main' }}>
              <CheckIcon sx={{ height: 16, width: 16, color: 'primary.contrastText' }} />
            </Box>
          )}
        </Box>
        <CardDescription sx={{ fontSize: '1.25rem', fontWeight: 700, mt: 0.5 }}>
          {t('plans_flexible_pricing', "Flexible Pricing")}
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', pt: 0, overflowY: 'auto' }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
            <Box component="span" sx={{ fontSize: '0.875rem' }}>{t('plans_feature_specific', "Choose specific features")}</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
            <Box component="span" sx={{ fontSize: '0.875rem' }}>{t('plans_feature_capacity', "Set capacity limits")}</Box>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
            <Box component="span" sx={{ fontSize: '0.875rem' }}>{t('plans_feature_scale', "Scale as you grow")}</Box>
          </Box>
        </Box>

        <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}>
          <Badge
            variant="secondary"
            sx={{ width: '100%', justifyContent: 'center', fontSize: '0.75rem' }}
          >
            {t('plans_custom_badge', "For unique needs")}
          </Badge>
        </Box>
      </CardContent>
    </Card>
  );
}
