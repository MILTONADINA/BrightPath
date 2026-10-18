import { useEntitlements } from '@/hooks/useEntitlements';
import LockIcon from '@mui/icons-material/Lock';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import { useFeatureAccess } from '@/hooks/usePlanGating';
import { getFeature } from '@/lib/features/featureRegistry';
import { ReactNode, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Box } from '@mui/material';
import CircularProgress from '@mui/material/CircularProgress';
import { ErrorState } from '@/components/shared/ErrorState';

interface PlanGateProps {
  /** The feature key required to view the content (preferred). */
  featureKey?: string;
  /** The plan required to view the content (legacy, use featureKey instead). */
  plan?: 'free' | 'pro' | 'premium';
  /** The content to render if the user has the required feature/plan. */
  children: ReactNode;
  /** An optional fallback component to render if the user does not have access. */
  fallback?: ReactNode;
  /** Feature name for the upgrade prompt (optional, auto-detected from featureKey if not provided) */
  featureName?: string;
  /** Feature description for the upgrade prompt (optional, auto-detected from featureKey if not provided) */
  featureDescription?: string;
}

const PLAN_NAMES: Record<'free' | 'pro' | 'premium', string> = {
  free: 'Free',
  pro: 'Pro',
  premium: 'Enterprise',
};

/**
 * A component that conditionally renders its children based on feature access or plan.
 * Shows a user-friendly upgrade prompt if access is not available.
 * Prefer using featureKey over plan for more granular control.
 */
export function PlanGate({
  featureKey,
  plan,
  children,
  fallback,
  featureName,
  featureDescription,
}: PlanGateProps) {
  const planAccess = useEntitlements();
  const { hasPlan, planCatalog } = planAccess;
  // Always call hook - pass empty string if featureKey is not provided (hook should handle this safely)
  const featureAccess = useFeatureAccess(featureKey || '');
  const { hasAccess: hasFeatureAccess } = featureAccess;
  const navigate = useNavigate();

  // Get feature metadata if featureKey is provided
  const feature = useMemo(() => {
    if (featureKey) {
      return getFeature(featureKey);
    }
    return null;
  }, [featureKey]);

  // Check access: feature-based (preferred) or plan-based (legacy)
  const hasAccess = featureKey ? hasFeatureAccess : plan ? hasPlan(plan) : true; // If neither provided, allow access (backward compatibility)

  const accessLoading = featureKey ? featureAccess.isLoading : plan ? planAccess.isLoading : false;
  const accessError = featureKey ? featureAccess.error : plan ? planAccess.error : null;
  const accessKnown = featureKey ? featureAccess.isKnown : plan ? planAccess.isKnown : true;
  const retryAccess = featureKey ? featureAccess.refetch : planAccess.refetch;

  if (accessLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
        <CircularProgress size={28} />
      </Box>
    );
  }

  if (accessError) {
    return (
      <ErrorState
        error={accessError}
        title="Feature access unavailable"
        message="BrightPath could not verify this tenant's plan entitlements."
        retry={() => void retryAccess()}
      />
    );
  }

  if (!accessKnown) {
    return (
      <ErrorState
        error={new Error('Entitlement state is not available')}
        title="Feature access unavailable"
        message="BrightPath has not received an authoritative entitlement result."
        retry={() => void retryAccess()}
      />
    );
  }

  if (hasAccess) {
    return <>{children}</>;
  }

  // If custom fallback provided, use it
  if (fallback !== undefined) {
    return <>{fallback}</>;
  }

  // Determine display name and description
  const displayName = featureName || feature?.label || 'This feature';
  const displayDescription =
    featureDescription ||
    feature?.description ||
    `Get access to powerful tools and capabilities for your school.`;

  // Determine required plan name
  let planName = 'a higher tier';
  if (plan) {
    planName = PLAN_NAMES[plan];
  } else if (feature) {
    // Try to determine plan from feature registry or plan matrix
    // For now, use a generic message
    planName = 'a higher tier';
  }

  return (
    <Card sx={{ border: '1px dashed', borderColor: 'divider' }}>
      <CardHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box sx={{ p: 1, borderRadius: '50%', bgcolor: 'grey.100' }}>
            <LockIcon sx={{ height: 20, width: 20, color: 'text.secondary' }} />
          </Box>
          <Box sx={{ flex: 1 }}>
            <CardTitle sx={{ fontSize: '1.125rem' }}>{displayName}</CardTitle>
            <CardDescription>Available on {planName} plan and higher</CardDescription>
          </Box>
        </Box>
      </CardHeader>
      <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          {displayDescription}
        </Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
          Your current plan ({planCatalog?.tier_name || 'Free'}) does not include this feature.
          Upgrade to unlock powerful tools for your school.
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button onClick={() => { void navigate('/settings/billing'); /* void: router navigation does not reject unhandled */ }} sx={{ flex: 1 }}>
            <TrendingUpIcon sx={{ height: 16, width: 16, mr: 1 }} />
            Request Upgrade
          </Button>
          <Button variant="outline" onClick={() => { void navigate('/settings'); /* void: router navigation does not reject unhandled */ }}>
            Contact Sales
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
