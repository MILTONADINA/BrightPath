/**
 * Plan Selection - Individual Plan Card
 */

import { useState } from "react";
import { onActivate } from "@/lib/a11y/activate";
import CheckIcon from "@mui/icons-material/Check";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PlanTemplate } from "@/types/common";
import Box from "@mui/material/Box";

interface PlanCardProps {
  plan: PlanTemplate;
  isSelected: boolean;
  onSelect: () => void;
  currency: string;
}

export function PlanCard({ plan, isSelected, onSelect, currency }: PlanCardProps) {
  const { t } = useTranslation('onboarding');
  const [isExpanded, setIsExpanded] = useState(false);

  const price = plan.pricing.monthly || 0;

  const getFeatureDisplay = (key: string) => ({
    name: key.replace(/_/g, " "),
  });

  return (
    <Card
      sx={{
        cursor: 'pointer',
        transition: 'box-shadow 0.2s, transform 0.2s',
        height: 400,
        display: 'flex',
        flexDirection: 'column',
        outline: isSelected ? '2px solid' : 'none',
        outlineColor: 'primary.main',
        boxShadow: isSelected ? 4 : 1,
        transform: isSelected ? 'scale(1.02)' : 'none',
        '&:hover': { boxShadow: 3, transform: isSelected ? 'scale(1.02)' : 'scale(1.01)' },
      }}
      onClick={onSelect} role="button" tabIndex={0} onKeyDown={onActivate(() => onSelect())}>
      <CardHeader sx={{ pb: 1.5, flexShrink: 0 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <CardTitle sx={{ fontSize: '1.125rem' }}>{plan.name}</CardTitle>
          {isSelected && (
            <Box sx={{ height: 24, width: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'primary.main' }}>
              <CheckIcon sx={{ height: 16, width: 16, color: 'primary.contrastText' }} />
            </Box>
          )}
        </Box>
        <CardDescription sx={{ fontSize: '1.25rem', fontWeight: 700, mt: 0.5 }}>
          {price.toLocaleString()} {currency}
          <Box component="span" sx={{ fontSize: '0.75rem', fontWeight: 400, color: 'text.secondary' }}>
            {" "}/ {t('month_short', 'mo')}
          </Box>
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', pt: 0, minHeight: 0 }}>
        <Box
          sx={{
            flex: 1,
            overflowY: isExpanded ? 'auto' : 'hidden',
            display: 'flex',
            flexDirection: 'column',
            gap: 1,
            pr: 0.5,
          }}
        >
          {Object.entries(plan.features)
            .slice(0, 4)
            .map(([key]) => {
              const display = getFeatureDisplay(key);
              return (
                <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                  <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                  <Box component="span" sx={{ fontSize: '0.875rem' }}>{display.name}</Box>
                </Box>
              );
            })}
          {Object.keys(plan.features).length > 4 && (
            <Collapsible
              open={isExpanded}
              onOpenChange={setIsExpanded}
            >
              <CollapsibleContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, mt: 1 }}>
                {Object.entries(plan.features)
                  .slice(4)
                  .map(([key]) => {
                    const display = getFeatureDisplay(key);
                    return (
                      <Box key={key} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                        <CheckIcon sx={{ height: 16, width: 16, color: 'primary.main', mt: 0.25, flexShrink: 0 }} />
                        <Box component="span" sx={{ fontSize: '0.875rem' }}>{display.name}</Box>
                      </Box>
                    );
                  })}
              </CollapsibleContent>
              <CollapsibleTrigger sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.75rem', color: 'primary.main', width: '100%', mt: 1, '&:hover': { textDecoration: 'underline' } }}>
                {isExpanded ? (
                  <>
                    <KeyboardArrowUpIcon sx={{ height: 12, width: 12 }} />
                    {t('show_less', 'Show less')}
                  </>
                ) : (
                  <>
                    <KeyboardArrowDownIcon sx={{ height: 12, width: 12 }} />+
                    {Object.keys(plan.features).length - 4} {t('more_features', 'more features')}
                  </>
                )}
              </CollapsibleTrigger>
            </Collapsible>
          )}
        </Box>

        {Object.keys(plan.parameters).length > 0 && (
          <Box sx={{ mt: 'auto', pt: 1.5, borderTop: 1, borderColor: 'divider', flexShrink: 0 }}>
            <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', display: 'flex', flexDirection: 'column', gap: 0.25 }}>
              {Object.entries(plan.parameters).map(([key, value]) => (
                <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{key.replace(/_/g, " ")}</span>
                  <Box component="span" sx={{ color: 'text.primary', fontWeight: 500 }}>
                    {String(value)}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
