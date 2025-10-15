/**
 * Examples Page
 * Development page showing Phase 1 feature usage
 */

import { DashboardLayout } from "@/components/DashboardLayout";
import { EntitlementsUsageExamples } from "@/examples/EntitlementsUsageExamples";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info } from "lucide-react";

export default function Examples() {
  return (
    <DashboardLayout>
      <div className="space-y-6">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            This page demonstrates Phase 1 features. Remove or gate this page before production.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="entitlements">
          <TabsList>
            <TabsTrigger value="entitlements">Entitlements</TabsTrigger>
            <TabsTrigger value="otp">OTP Flow</TabsTrigger>
            <TabsTrigger value="consents">Consents</TabsTrigger>
          </TabsList>

          <TabsContent value="entitlements">
            <EntitlementsUsageExamples />
          </TabsContent>

          <TabsContent value="otp">
            <div className="p-6">
              <h2 className="text-2xl font-bold mb-4">OTP Signup Flow</h2>
              <p className="text-muted-foreground">
                See <code>/school-admin/signup</code> for phone OTP signup implementation.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="consents">
            <div className="p-6">
              <h2 className="text-2xl font-bold mb-4">Consent Management</h2>
              <p className="text-muted-foreground">
                See <code>/settings/communication-preferences</code> for consent management UI.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
