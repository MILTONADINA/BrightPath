import { DashboardLayout } from "@/components/DashboardLayout";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCommunications } from "@/hooks/useCommunication";
import { CommunicationsTab } from "@/components/communication/CommunicationsTab";
import { TemplatesTab } from "@/components/communication/TemplatesTab";
import { RecipientsTab } from "@/components/communication/RecipientsTab";
import { MessageTemplates } from "@/components/communication/MessageTemplates";
import { CommunicationSettingsDialog } from "@/components/communication/CommunicationSettingsDialog";
import { MessageApprovalCard } from "@/components/communication/MessageApprovalCard";
import { MessageSquare, FileText, Users, Send, Settings } from "lucide-react";
import { useState } from "react";
import { usePermission } from "@/lib/rbac";

const Communication = () => {
  const { data: communications } = useCommunications(10);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const canManageSettings = usePermission("manage_system_settings");

  const totalSent = communications?.reduce((sum, comm) => sum + (comm._count?.sent || 0), 0) || 0;
  const totalFailed = communications?.reduce((sum, comm) => sum + (comm._count?.failed || 0), 0) || 0;
  const totalRecipients = communications?.reduce((sum, comm) => sum + (comm._count?.recipients || 0), 0) || 0;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Communication Center</h1>
            <p className="text-muted-foreground">
              Send bulk SMS, emails, and WhatsApp messages to students, parents, and staff
            </p>
          </div>
          {canManageSettings && (
            <Button variant="outline" onClick={() => setSettingsOpen(true)}>
              <Settings className="mr-2 h-4 w-4" />
              Settings
            </Button>
          )}
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Send className="h-4 w-4 text-primary" />
                <p className="text-sm text-muted-foreground">Total Sent</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{totalSent}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-success" />
                <p className="text-sm text-muted-foreground">Recipients</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-success">{totalRecipients}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4 text-warning" />
                <p className="text-sm text-muted-foreground">Failed</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-warning">{totalFailed}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-blue-500" />
                <p className="text-sm text-muted-foreground">Templates</p>
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-500">{communications?.length || 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="communications" className="space-y-6">
          <TabsList>
            <TabsTrigger value="communications">Communications</TabsTrigger>
            <TabsTrigger value="templates">Templates</TabsTrigger>
            <TabsTrigger value="recipients">Recipients</TabsTrigger>
            {canManageSettings && <TabsTrigger value="approvals">Approvals</TabsTrigger>}
          </TabsList>

          <TabsContent value="communications">
            <CommunicationsTab />
          </TabsContent>

        <TabsContent value="templates">
          <MessageTemplates />
        </TabsContent>

          <TabsContent value="recipients">
            <RecipientsTab />
          </TabsContent>

          {canManageSettings && (
            <TabsContent value="approvals">
              <MessageApprovalCard />
            </TabsContent>
          )}
        </Tabs>
      </div>

      <CommunicationSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </DashboardLayout>
  );
};

export default Communication;
