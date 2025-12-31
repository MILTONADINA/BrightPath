/**
 * Subscription Settings Page
 * For tenants to view and manage their subscription
 */

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import CreditCardIcon from "@mui/icons-material/CreditCard";
import ErrorIcon from "@mui/icons-material/Error";
import InventoryIcon from "@mui/icons-material/Inventory";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { format } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function SubscriptionSettings() {
  const { subscription, entitlements, isLoading } = useEntitlements();
  const { profile } = useAuth();

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Loading subscription..." />;
  }

  const getStatusBadge = (status: string) => {
    const badges = {
      trial: <Badge className="bg-blue-500">Trial</Badge>,
      active: <Badge className="bg-green-500">Active</Badge>,
      grace: <Badge className="bg-yellow-500">Grace Period</Badge>,
      lapsed: <Badge variant="destructive">Lapsed</Badge>,
      cancelled: <Badge variant="outline">Cancelled</Badge>,
    };
    return badges[status as keyof typeof badges] || <Badge>{status}</Badge>;
  };

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Subscription & Billing</h1>
        <p className="text-muted-foreground">
          Manage your subscription plan and view usage
        </p>
      </div>

      {subscription?.status === "trial" && subscription.trial_ends_at && (
        <Alert>
          <ErrorIcon className="h-4 w-4" />
          <AlertTitle>Trial Period</AlertTitle>
          <AlertDescription>
            Your trial ends on {format(new Date(subscription.trial_ends_at), "PPP")}. 
            Upgrade now to continue using all features.
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {/* Current Plan */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Current Plan</CardTitle>
              {subscription && getStatusBadge(subscription.status)}
            </div>
            <CardDescription>
              Your subscription details and status
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {subscription ? (
              <>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarTodayIcon className="h-4 w-4 text-muted-foreground" />
                      <span className="text-sm">Current Period</span>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(subscription.current_period_start), "PP")} - 
                    {format(new Date(subscription.current_period_end), "PP")}
                  </p>
                </div>

                {subscription.cancel_at_period_end && (
                  <Alert variant="destructive">
                    <ErrorIcon className="h-4 w-4" />
                    <AlertTitle>Cancellation Scheduled</AlertTitle>
                    <AlertDescription>
                      Your subscription will end on {format(new Date(subscription.current_period_end), "PPP")}
                    </AlertDescription>
                  </Alert>
                )}

                <div className="flex gap-2 pt-4 border-t">
                  <Button className="flex-1">
                    <TrendingUpIcon className="h-4 w-4 mr-2" />
                    Upgrade Plan
                  </Button>
                  <Button variant="outline">
                    <CreditCardIcon className="h-4 w-4 mr-2" />
                    Billing
                  </Button>
                </div>
              </>
            ) : (
              <div className="text-center py-8">
                <InventoryIcon className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-semibold mb-2">No Active Subscription</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Choose a plan to get started
                </p>
                <Button>
                  <TrendingUpIcon className="h-4 w-4 mr-2" />
                  View Plans
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Features & Entitlements */}
        <Card>
          <CardHeader>
            <CardTitle>Plan Features</CardTitle>
            <CardDescription>
              Features included in your current plan
            </CardDescription>
          </CardHeader>
          <CardContent>
            {entitlements.length > 0 ? (
              <div className="space-y-3">
                {entitlements.map((entitlement: unknown) => (
                  <div key={entitlement.feature_key} className="flex items-center justify-between">
                    <span className="text-sm">{entitlement.feature_key.replace(/_/g, " ")}</span>
                    <div className="flex items-center gap-2">
                      {entitlement.limit_value ? (
                        <Badge variant="outline">{entitlement.limit_value}</Badge>
                      ) : (
                        <Badge variant="secondary">Unlimited</Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">
                No features available. Subscribe to a plan to access features.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Usage Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Usage Overview</CardTitle>
          <CardDescription>
            Track your current usage against plan limits
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Messages Sent</span>
                <span className="text-muted-foreground">0 / Unlimited</span>
              </div>
              <Progress value={0} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span>Storage Used</span>
                <span className="text-muted-foreground">0 GB / Unlimited</span>
              </div>
              <Progress value={0} />
            </div>
            <p className="text-xs text-muted-foreground">
              Usage resets monthly on your billing date
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
