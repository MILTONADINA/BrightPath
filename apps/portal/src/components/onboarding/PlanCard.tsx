/**
 * Plan Selection - Individual Plan Card
 */

import { useState } from "react";
import CheckIcon from "@mui/icons-material/Check";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import Box from "@mui/material/Box";
import { useTranslation } from "react-i18next";
import { onActivate } from "@/lib/a11y/activate";
import type { PlanCatalog } from "@/lib/entitlements/planService";
import { PLAN_CATALOG_CURRENCY } from "@/lib/platform-billing";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

interface PlanCardProps {
  plan: PlanCatalog;
  isSelected: boolean;
  onSelect: () => void;
}

function featureLabel(key: string, value: unknown): string {
  const label = key.replace(/_gb$/, "").replace(/_/g, " ");
  if (typeof value === "number") {
    return `${label}: ${value}${key.endsWith("_gb") ? " GB" : ""}`;
  }
  if (typeof value === "string" && value.trim()) return `${label}: ${value}`;
  return label;
}

export function PlanCard({ plan, isSelected, onSelect }: PlanCardProps) {
  const { t } = useTranslation("onboarding");
  const [isExpanded, setIsExpanded] = useState(false);
  const price = plan.monthly_price_cents / 100;
  const features = Object.entries(plan.features ?? {}).filter(
    ([, value]) => value !== false && value !== null && value !== undefined,
  );

  return (
    <Card
      sx={{
        cursor: "pointer",
        transition: "box-shadow 0.2s, transform 0.2s",
        height: 400,
        display: "flex",
        flexDirection: "column",
        outline: isSelected ? "2px solid" : "none",
        outlineColor: "primary.main",
        boxShadow: isSelected ? 4 : 1,
        transform: isSelected ? "scale(1.02)" : "none",
        "&:hover": { boxShadow: 3, transform: isSelected ? "scale(1.02)" : "scale(1.01)" },
      }}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={onActivate(onSelect)}
    >
      <CardHeader sx={{ pb: 1.5, flexShrink: 0 }}>
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <CardTitle sx={{ fontSize: "1.125rem" }}>{plan.display_name || plan.name}</CardTitle>
          {isSelected && (
            <Box sx={{ height: 24, width: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", bgcolor: "primary.main" }}>
              <CheckIcon sx={{ height: 16, width: 16, color: "primary.contrastText" }} />
            </Box>
          )}
        </Box>
        <CardDescription sx={{ fontSize: "1.25rem", fontWeight: 700, mt: 0.5 }}>
          {price === 0 ? t("free", "Free") : `${price.toLocaleString()} ${PLAN_CATALOG_CURRENCY}`}
          {price > 0 && <Box component="span" sx={{ fontSize: "0.75rem", fontWeight: 400, color: "text.secondary" }}> / {t("month_short", "mo")}</Box>}
        </CardDescription>
      </CardHeader>
      <CardContent sx={{ flex: 1, display: "flex", flexDirection: "column", pt: 0, minHeight: 0 }}>
        <Box sx={{ flex: 1, overflowY: isExpanded ? "auto" : "hidden", display: "flex", flexDirection: "column", gap: 1, pr: 0.5 }}>
          {features.slice(0, 4).map(([key, value]) => (
            <Box key={key} sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
              <CheckIcon sx={{ height: 16, width: 16, color: "primary.main", mt: 0.25, flexShrink: 0 }} />
              <Box component="span" sx={{ fontSize: "0.875rem" }}>{featureLabel(key, value)}</Box>
            </Box>
          ))}
          {features.length > 4 && (
            <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
              <CollapsibleContent sx={{ display: "flex", flexDirection: "column", gap: 1, mt: 1 }}>
                {features.slice(4).map(([key, value]) => (
                  <Box key={key} sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                    <CheckIcon sx={{ height: 16, width: 16, color: "primary.main", mt: 0.25, flexShrink: 0 }} />
                    <Box component="span" sx={{ fontSize: "0.875rem" }}>{featureLabel(key, value)}</Box>
                  </Box>
                ))}
              </CollapsibleContent>
              <CollapsibleTrigger sx={{ display: "flex", alignItems: "center", gap: 0.5, fontSize: "0.75rem", color: "primary.main", width: "100%", mt: 1 }}>
                {isExpanded ? <KeyboardArrowUpIcon sx={{ height: 12, width: 12 }} /> : <KeyboardArrowDownIcon sx={{ height: 12, width: 12 }} />}
                {isExpanded ? t("show_less", "Show less") : `+${features.length - 4} ${t("more_features", "more features")}`}
              </CollapsibleTrigger>
            </Collapsible>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
