/**
 * Pricing Tiers Page
 * View available pricing tiers
 */

import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import { ErrorState } from "@/components/shared/ErrorState";
import StarIcon from "@mui/icons-material/Star";
import GroupIcon from "@mui/icons-material/Group";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { usePricingTiers } from "@/hooks/usePricingTiers";
import { useTranslation } from "react-i18next";

interface PricingTier { id: string; name: string; display_name: string; price_monthly: number; price_annual?: number; currency: string; max_students?: number; features?: string[] }

export default function PricingTiersPage() {
  const { t } = useTranslation('pages');
  const { data: tiers, isLoading, error: tiersError } = usePricingTiers();

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[400px]"><CircularProgress className="h-8 w-8 animate-spin text-primary" /></div>;
  }


  // Error state
  if (error) {
    return (
      <ErrorState
        error={error}
        title="Failed to load"
        message="Please try again or contact support."
      />
    );
  }
  const typedTiers = (tiers || []) as PricingTier[];

  return (
    <div className="space-y-6">
      <PageHeader title="Pricing Tiers" description="Available subscription plans" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Plans</CardTitle>
            <StarIcon className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">{typedTiers.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Lowest</CardTitle>
            <AttachMoneyIcon className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-green-600">{typedTiers.length > 0 ? `${typedTiers[0].currency} ${typedTiers[0].price_monthly}` : "-"}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Premium</CardTitle>
            <StarIcon className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold text-purple-600">{typedTiers.length > 0 ? `${typedTiers[typedTiers.length - 1].currency} ${typedTiers[typedTiers.length - 1].price_monthly}` : "-"}</div></CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {typedTiers.map((tier) => (
          <Card key={tier.id} className="flex flex-col">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{tier.display_name}</CardTitle>
                <Badge className="bg-blue-100 text-blue-800">{tier.name}</Badge>
              </div>
              <CardDescription>
                <span className="text-3xl font-bold">{tier.currency} {tier.price_monthly}</span>
                <span className="text-muted-foreground">/month</span>
              </CardDescription>
              {tier.price_annual && (
                <p className="text-sm text-muted-foreground">or {tier.currency} {tier.price_annual}/year</p>
              )}
            </CardHeader>
            <CardContent className="flex-1">
              <div className="flex items-center gap-2 mb-4">
                <GroupIcon className="h-4 w-4 text-blue-500" />
                <span>{tier.max_students ? `Up to ${tier.max_students} students` : "Unlimited students"}</span>
              </div>
              <ul className="space-y-2">
                {(tier.features || []).slice(0, 5).map((feature) => (
                  <li key={feature} className="flex items-center gap-2">
                    <CheckCircleIcon className="h-4 w-4 text-green-500" />
                    <span className="text-sm">{feature}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      {typedTiers.length === 0 && (
        <Card>
          <CardContent className="text-center py-12 text-muted-foreground">
            <StarIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
            <p>No pricing tiers configured</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
