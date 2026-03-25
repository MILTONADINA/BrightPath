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
import Box from "@mui/material/Box";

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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, gap: { md: 1.5 } ,  display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2.5 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box component="h1" sx={{ fontSize: { md: '1.875rem' }, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Communication Center</Box>
            <Box component="p" sx={{ fontSize: { md: '1rem' }, color: 'text.secondary', mt: { sm: 0.5 } }}>
              Send bulk SMS, emails, and WhatsApp messages to students, parents, and staff
            </Box>
          </Box>
          {canManageSettings && (
            <Button variant="outline" onClick={() => setSettingsOpen(true)}  sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
              <SettingsIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
              Settings
            </Button>
          )}
        </Box>

        {/* Statistics Cards */}
        <Box sx={{ gap: { sm: 2 }, gridTemplateColumns: { md: 'repeat(4, 1fr)' } ,  display: 'grid', gap: 2.5, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ gap: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <SendIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Total Sent</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>{totalSent}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ gap: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <PeopleIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'success.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Recipients</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>{totalRecipients}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ gap: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <ChatIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'warning.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Failed</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>{totalFailed}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ gap: { sm: 1 } ,  display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <DescriptionIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Templates</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'primary.main' }}>{communications?.length || 0}</Box>
            </CardContent>
          </Card>
        </Box>

        {/* Tabs */}
        <Tabs defaultValue="communications" sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 } }}>
          <TabsList sx={{ width: { sm: 'auto' }, flexWrap: 'wrap', gap: { sm: 0.5 }, p: { md: 0.5 }, height: { md: 40 } }}>
            <TabsTrigger value="communications" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>
              <Box component="span" sx={{ display: { sm: 'inline' } }}>Communications</Box>
              <Box component="span" sx={{ display: { sm: 'none' } }}>Comms</Box>
            </TabsTrigger>
            <TabsTrigger value="templates" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Templates</TabsTrigger>
            <TabsTrigger value="recipients" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Recipients</TabsTrigger>
            {canManageSettings && <TabsTrigger value="approvals" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Approvals</TabsTrigger>}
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
      </Box>

      <CommunicationSettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
      />
    </>
  );
};

export default Communication;
