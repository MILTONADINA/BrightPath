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

import Box from "@mui/material/Box";
import { compareExactMoney } from '@/lib/exact-money';
import { formatMoneyWithCurrencySymbol } from '@/lib/currency-code-display';

interface PricingTier { id: string; name: string; display_name: string; price_monthly: string; price_annual?: string; currency: string; max_students?: number; features?: string[] }

export default function PricingTiersPage() {
  const { data: tiers, isLoading, error, } = usePricingTiers();

  if (isLoading) {
    return <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '400px' }}><CircularProgress size={32} sx={{ color: 'primary.main' }} /></Box>;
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
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Pricing Tiers" description="Available subscription plans" />

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 2 }}>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Total Plans</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'warning.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700 }}>{typedTiers.length}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Lowest</CardTitle>
            <AttachMoneyIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'green.600' }}>{typedTiers.length > 0 ? formatMoneyWithCurrencySymbol(typedTiers[0].price_monthly, typedTiers[0].currency) : "-"}</Box></CardContent>
        </Card>
        <Card>
          <CardHeader sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', gap: 0, pb: 1 }}>
            <CardTitle sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Premium</CardTitle>
            <StarIcon sx={{ height: 16, width: 16, color: 'secondary.main' }} />
          </CardHeader>
          <CardContent><Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'purple.600' }}>{typedTiers.length > 0 ? formatMoneyWithCurrencySymbol(typedTiers[typedTiers.length - 1].price_monthly, typedTiers[typedTiers.length - 1].currency) : "-"}</Box></CardContent>
        </Card>
      </Box>

      <Box sx={{ gridTemplateColumns: { md: 'repeat(3, 1fr)' } ,  display: 'grid', gap: 3 }}>
        {typedTiers.map((tier) => (
          <Card key={tier.id} sx={{ display: 'flex', flexDirection: 'column' }}>
            <CardHeader>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <CardTitle>{tier.display_name}</CardTitle>
                <Badge sx={{ bgcolor: 'primary.light', color: 'primary.main' }}>{tier.name}</Badge>
              </Box>
              <CardDescription>
                <Box component="span" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>{formatMoneyWithCurrencySymbol(tier.price_monthly, tier.currency)}</Box>
                <Box component="span" sx={{ color: 'text.secondary' }}>/month</Box>
              </CardDescription>
              {tier.price_annual && compareExactMoney(tier.price_annual, '0.00') === 1 && (
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>or {formatMoneyWithCurrencySymbol(tier.price_annual, tier.currency)}/year</Box>
              )}
            </CardHeader>
            <CardContent sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <GroupIcon sx={{ height: 16, width: 16, color: 'primary.main' }} />
                <span>{tier.max_students ? `Up to ${tier.max_students} students` : "Unlimited students"}</span>
              </Box>
              <Box component="ul" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {(tier.features || []).slice(0, 5).map((feature) => (
                  <Box component="li" key={feature} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <CheckCircleIcon sx={{ height: 16, width: 16, color: 'success.main' }} />
                    <Box component="span" sx={{ fontSize: '0.875rem' }}>{feature}</Box>
                  </Box>
                ))}
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {typedTiers.length === 0 && (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
            <StarIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
            <p>No pricing tiers configured</p>
          </CardContent>
        </Card>
      )}
    </Box>
  );
}
