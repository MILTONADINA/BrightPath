/**
 * Entitlements Usage Examples
 * Demonstrates how to use entitlements system in components
 */

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PlanGate } from "@/components/entitlements/PlanGate";
import { FeatureGuard } from "@/components/entitlements/FeatureGuard";
import { useEntitlements } from "@/hooks/useEntitlements";
import { useStepUpVerification } from "@/hooks/useStepUpVerification";
import { StepUpVerification } from "@/components/guards/StepUpVerification";
import { MessageComposer } from "@/components/messaging/MessageComposer";
import { useToast } from "@/hooks/use-toast";
import { Lock, Zap, Shield, MessageSquare } from "lucide-react";

export function EntitlementsUsageExamples() {
  const { planInfo, canPerformAction } = useEntitlements();
  const {
    isVerifying,
    pendingAction,
    requireVerification,
    handleVerified,
    handleCancel,
  } = useStepUpVerification();
  const { toast } = useToast();
  const [showMessaging, setShowMessaging] = useState(false);

  // Example 1: Simple feature gate
  const handleAnalyticsClick = () => {
    toast({ title: "Analytics feature clicked" });
  };

  // Example 2: Usage limit check
  const handleBulkImport = async () => {
    const currentStudentCount = 450; // This would come from your data
    const result = await canPerformAction("max_students", currentStudentCount + 50);

    if (!result.allowed) {
      toast({
        title: "Limit reached",
        description: result.reason,
        variant: "destructive",
      });
      return;
    }

    toast({ title: "Bulk import started" });
  };

  // Example 3: Step-up verification for sensitive action
  const handlePaymentSettingsClick = () => {
    requireVerification("Update payment settings", () => {
      toast({ title: "Payment settings opened (verified)" });
      // Navigate to payment settings or open modal
    });
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Entitlements Examples</h1>
        <p className="text-muted-foreground">
          Current Plan: <strong>{planInfo?.name || "Loading..."}</strong> ({planInfo?.tier})
        </p>
      </div>

      {/* Example 1: PlanGate Component */}
      <Card>
        <CardHeader>
          <CardTitle>Example 1: PlanGate Component</CardTitle>
          <CardDescription>
            Entire sections can be gated with PlanGate. Shows upgrade CTA automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PlanGate featureKey="analytics_dashboard">
            <Button onClick={handleAnalyticsClick}>
              <Zap className="mr-2 h-4 w-4" />
              Open Analytics Dashboard
            </Button>
          </PlanGate>
        </CardContent>
      </Card>

      {/* Example 2: FeatureGuard for UI Elements */}
      <Card>
        <CardHeader>
          <CardTitle>Example 2: FeatureGuard for Conditional Rendering</CardTitle>
          <CardDescription>
            Hide/show specific buttons or features without upgrade prompts.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <FeatureGuard
            featureKey="whatsapp_messaging"
            fallback={
              <div className="flex items-center space-x-2 text-muted-foreground">
                <Lock className="h-4 w-4" />
                <span className="text-sm">WhatsApp messaging not available on your plan</span>
              </div>
            }
          >
            <Button variant="outline" onClick={() => setShowMessaging(true)}>
              <MessageSquare className="mr-2 h-4 w-4" />
              Send WhatsApp Message
            </Button>
          </FeatureGuard>

          <FeatureGuard
            featureKey="sms_messaging"
            fallback={
              <div className="flex items-center space-x-2 text-muted-foreground">
                <Lock className="h-4 w-4" />
                <span className="text-sm">SMS messaging requires Standard plan or higher</span>
              </div>
            }
          >
            <Button variant="outline">
              <MessageSquare className="mr-2 h-4 w-4" />
              Send SMS
            </Button>
          </FeatureGuard>
        </CardContent>
      </Card>

      {/* Example 3: Usage Limits */}
      <Card>
        <CardHeader>
          <CardTitle>Example 3: Usage Limits Check</CardTitle>
          <CardDescription>
            Check limits before allowing actions (e.g., student count, storage)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Current students: 450 / {planInfo?.parameters.max_students || "∞"}
          </p>
          <Button onClick={handleBulkImport}>
            Import 50 Students (Limit Check)
          </Button>
        </CardContent>
      </Card>

      {/* Example 4: Step-Up Verification */}
      <Card>
        <CardHeader>
          <CardTitle>Example 4: Step-Up Verification</CardTitle>
          <CardDescription>
            Sensitive actions require phone verification (payment settings, plan changes)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button onClick={handlePaymentSettingsClick}>
            <Shield className="mr-2 h-4 w-4" />
            Configure Payment Settings (Requires Verification)
          </Button>
        </CardContent>
      </Card>

      {/* Example 5: Consent-Based Messaging */}
      {showMessaging && (
        <Card>
          <CardHeader>
            <CardTitle>Example 5: Consent-Based Messaging</CardTitle>
            <CardDescription>
              Automatic consent checks and channel fallbacks
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MessageComposer
              recipientId="demo-user-id"
              recipientName="Demo Parent"
              onSent={() => setShowMessaging(false)}
            />
          </CardContent>
        </Card>
      )}

      {/* Step-Up Verification Modal */}
      <StepUpVerification
        action={pendingAction?.name || ""}
        onVerified={handleVerified}
        onCancel={handleCancel}
        open={isVerifying}
      />
    </div>
  );
}
