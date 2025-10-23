/**
 * Feature Gate Usage Examples
 * Demonstrates how to use UnifiedFeatureGate component
 */

import { UnifiedFeatureGate } from "./UnifiedFeatureGate";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, MessageSquare, Brain, BarChart3 } from "lucide-react";
import { useFeatureGate } from "@/hooks/useFeatureGate";

export function FeatureGateExample() {
  // Example 1: Gate a button action
  return (
    <div className="space-y-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle>Example 1: Gate a Button</CardTitle>
          <CardDescription>
            Button is only visible/enabled if feature is in plan and role has access
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UnifiedFeatureGate featureId="ai.ocr.marks">
            <Button>
              <FileText className="mr-2 h-4 w-4" />
              Scan Mark Sheets (OCR)
            </Button>
          </UnifiedFeatureGate>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Example 2: Gate with Quota Check</CardTitle>
          <CardDescription>
            Check if user is within usage limits before allowing action
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UnifiedFeatureGate
            featureId="communication.sms"
            checkQuota={true}
            currentUsage={450}
          >
            <Button>
              <MessageSquare className="mr-2 h-4 w-4" />
              Send SMS (450/500 used)
            </Button>
          </UnifiedFeatureGate>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Example 3: Gate with Custom Fallback</CardTitle>
          <CardDescription>
            Show custom UI when feature is not available
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UnifiedFeatureGate
            featureId="ai.summaries.weekly-digest"
            fallback={
              <div className="p-4 border border-dashed rounded-lg text-center text-muted-foreground">
                <Brain className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Weekly Digest is not available in your plan</p>
              </div>
            }
            showUpgradeCTA={false}
          >
            <Button variant="outline">
              <Brain className="mr-2 h-4 w-4" />
              Generate Weekly Digest
            </Button>
          </UnifiedFeatureGate>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Example 4: Gate Entire Section</CardTitle>
          <CardDescription>
            Hide/show entire sections based on plan access
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UnifiedFeatureGate featureId="analytics.custom-reports">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Custom Reports Builder</h3>
              <p className="text-sm text-muted-foreground">
                Create custom reports with drag-and-drop interface
              </p>
              <Button>
                <BarChart3 className="mr-2 h-4 w-4" />
                Build Report
              </Button>
            </div>
          </UnifiedFeatureGate>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Example 5: Programmatic Check with Hook</CardTitle>
          <CardDescription>
            Use hook for conditional logic in component code
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProgrammaticExample />
        </CardContent>
      </Card>
    </div>
  );
}

function ProgrammaticExample() {
  const { allowed, loading } = useFeatureGate("ai.finance.reminder-texts");

  if (loading) {
    return <p className="text-sm text-muted-foreground">Checking access...</p>;
  }

  return (
    <div className="space-y-2">
      <p className="text-sm">
        Finance Reminder Templates: <strong>{allowed ? "✓ Available" : "✗ Not Available"}</strong>
      </p>
      {allowed && (
        <Button variant="outline" size="sm">
          Generate Reminder
        </Button>
      )}
    </div>
  );
}

// Example: Gate a route component
export function GatedRouteExample() {
  return (
    <UnifiedFeatureGate 
      featureId="group.analytics"
      showUpgradeCTA={true}
    >
      <div className="p-6">
        <h1 className="text-3xl font-bold">Group Analytics Dashboard</h1>
        <p className="text-muted-foreground mt-2">
          View aggregated analytics across all schools in your network
        </p>
        {/* Dashboard content here */}
      </div>
    </UnifiedFeatureGate>
  );
}
