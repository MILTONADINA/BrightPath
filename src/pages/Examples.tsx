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
      <div className="space-y-8 sm:space-y-6">
        <Alert className="border-2 sm:border">
          <Info className="h-6 w-6 sm:h-4 sm:w-4" />
          <AlertDescription className="text-lg sm:text-sm">
            This page demonstrates Phase 1 features. Remove or gate this page before production.
          </AlertDescription>
        </Alert>

        <Tabs defaultValue="entitlements">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="entitlements" className="touch-manipulation flex-1 sm:flex-initial text-base sm:text-sm">Entitlements</TabsTrigger>
            <TabsTrigger value="otp" className="touch-manipulation flex-1 sm:flex-initial text-base sm:text-sm">OTP Flow</TabsTrigger>
            <TabsTrigger value="consents" className="touch-manipulation flex-1 sm:flex-initial text-base sm:text-sm">Consents</TabsTrigger>
          </TabsList>

          <TabsContent value="entitlements" className="mt-8 sm:mt-6">
            <EntitlementsUsageExamples />
          </TabsContent>

          <TabsContent value="otp" className="mt-8 sm:mt-6">
            <div className="p-8 sm:p-6">
              <h2 className="text-4xl sm:text-2xl font-bold mb-6 sm:mb-4">OTP Signup Flow</h2>
              <p className="text-lg sm:text-base text-muted-foreground">
                See <code className="bg-muted px-3 py-1.5 sm:px-2 sm:py-1 rounded text-base sm:text-sm">/school-admin/signup</code> for phone OTP signup implementation.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="consents" className="mt-8 sm:mt-6">
            <div className="p-8 sm:p-6">
              <h2 className="text-4xl sm:text-2xl font-bold mb-6 sm:mb-4">Consent Management</h2>
              <p className="text-lg sm:text-base text-muted-foreground">
                See <code className="bg-muted px-3 py-1.5 sm:px-2 sm:py-1 rounded text-base sm:text-sm">/settings/communication-preferences</code> for consent management UI.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
