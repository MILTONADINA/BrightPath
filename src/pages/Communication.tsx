import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ChatIcon from "@mui/icons-material/Chat";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import SettingsIcon from "@mui/icons-material/Settings";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCommunications } from "@/hooks/useCommunication";
import { CommunicationsTab } from "@/components/communication/CommunicationsTab";
import { TemplatesTab } from "@/components/communication/TemplatesTab";
import { RecipientsTab } from "@/components/communication/RecipientsTab";
import { MessageTemplates } from "@/components/communication/MessageTemplates";
import { CommunicationSettingsDialog } from "@/components/communication/CommunicationSettingsDialog";
import { MessageApprovalCard } from "@/components/communication/MessageApprovalCard";
import { useState } from "react";
import { useCapabilities } from "@/hooks/useCapabilities";

const Communication = () => {
  const { data: communications } = useCommunications(10);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { canPerformAction } = useCapabilities();
  const canManageSettings = canPerformAction("manage_system_settings");

  const totalSent = communications?.reduce((sum, comm) => sum + (comm._count?.sent || 0), 0) || 0;
  const totalFailed = communications?.reduce((sum, comm) => sum + (comm._count?.failed || 0), 0) || 0;
  const totalRecipients = communications?.reduce((sum, comm) => sum + (comm._count?.recipients || 0), 0) || 0;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 sm:gap-4 md:gap-3">
          <div className="flex-1 min-w-0">
            <h1 className="text-4xl sm:text-3xl md:text-3xl font-bold truncate">Communication Center</h1>
            <p className="text-xl sm:text-lg md:text-base text-muted-foreground mt-2 sm:mt-1">
              Send bulk SMS, emails, and WhatsApp messages to students, parents, and staff
            </p>
          </div>
          {canManageSettings && (
            <Button variant="outline" onClick={() => setSettingsOpen(true)} className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
              <SettingsIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
              Settings
            </Button>
          )}
        </div>

        {/* Statistics Cards */}
        <div className="grid gap-5 sm:gap-4 grid-cols-2 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-3 sm:pb-2 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <SendIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-primary" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Total Sent</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 sm:p-4 md:p-6">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold">{totalSent}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-2 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <PeopleIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-success" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Recipients</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 sm:p-4 md:p-6">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold text-success">{totalRecipients}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-2 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <ChatIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-warning" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Failed</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 sm:p-4 md:p-6">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold text-warning">{totalFailed}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-3 sm:pb-2 p-5 sm:p-4 md:p-6">
              <div className="flex items-center gap-3 sm:gap-2">
                <DescriptionIcon className="h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4 text-blue-500" />
                <p className="text-base sm:text-sm md:text-sm text-muted-foreground">Templates</p>
              </div>
            </CardHeader>
            <CardContent className="p-5 sm:p-4 md:p-6">
              <p className="text-3xl sm:text-2xl md:text-2xl font-bold text-blue-500">{communications?.length || 0}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="communications" className="space-y-6 sm:space-y-5 md:space-y-6">
          <TabsList className="w-full sm:w-auto flex-wrap gap-2 sm:gap-1 p-2 sm:p-1.5 md:p-1 h-auto md:h-10">
            <TabsTrigger value="communications" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">
              <span className="hidden sm:inline">Communications</span>
              <span className="sm:hidden">Comms</span>
            </TabsTrigger>
            <TabsTrigger value="templates" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Templates</TabsTrigger>
            <TabsTrigger value="recipients" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Recipients</TabsTrigger>
            {canManageSettings && <TabsTrigger value="approvals" className="text-lg sm:text-base md:text-sm min-h-[56px] sm:min-h-[48px] md:min-h-[36px] px-5 sm:px-4 md:px-3 flex-1 sm:flex-initial touch-manipulation">Approvals</TabsTrigger>}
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
    </>
  );
};

export default Communication;
