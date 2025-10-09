import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, FileText, AlertTriangle, Laptop } from "lucide-react";
import { MFASetup } from "@/components/mfa/MFASetup";
import { AuditLogViewer } from "@/components/security/AuditLogViewer";
import { SecurityEventsList } from "@/components/security/SecurityEventsList";
import { ActiveSessionsList } from "@/components/security/ActiveSessionsList";

export default function SecurityDashboard() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Shield className="h-8 w-8" />
          Security Dashboard
        </h1>
        <p className="text-muted-foreground mt-2">
          Manage authentication, monitor activity, and review security events
        </p>
      </div>

      <Tabs defaultValue="mfa" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="mfa">
            <Shield className="h-4 w-4 mr-2" />
            MFA
          </TabsTrigger>
          <TabsTrigger value="sessions">
            <Laptop className="h-4 w-4 mr-2" />
            Sessions
          </TabsTrigger>
          <TabsTrigger value="events">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Events
          </TabsTrigger>
          <TabsTrigger value="audit">
            <FileText className="h-4 w-4 mr-2" />
            Audit Logs
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mfa" className="space-y-4">
          <MFASetup />
        </TabsContent>

        <TabsContent value="sessions" className="space-y-4">
          <ActiveSessionsList />
        </TabsContent>

        <TabsContent value="events" className="space-y-4">
          <SecurityEventsList />
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <AuditLogViewer />
        </TabsContent>
      </Tabs>
    </div>
  );
}
