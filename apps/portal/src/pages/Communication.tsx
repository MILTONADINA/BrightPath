import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ChatIcon from "@mui/icons-material/Chat";
import DescriptionIcon from "@mui/icons-material/Description";
import PeopleIcon from "@mui/icons-material/People";
import SendIcon from "@mui/icons-material/Send";
import SettingsIcon from "@mui/icons-material/Settings";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useCommunications } from "@/hooks/useCommunication";
import { CommunicationsTab } from "@/components/communication/CommunicationsTab";

import { RecipientsTab } from "@/components/communication/RecipientsTab";
import { MessageTemplates } from "@/components/communication/MessageTemplates";
import { CommunicationSettingsDialog } from "@/components/communication/CommunicationSettingsDialog";
import { MessageApprovalCard } from "@/components/communication/MessageApprovalCard";
import { CreateCommunicationDialog } from "@/components/communication/CommunicationDialog";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useAuth } from "@/contexts/AuthContext";
import Box from "@mui/material/Box";
import { ErrorState } from '@/components/shared/ErrorState';

const COMMUNICATION_WINDOW = 10;

const Communication = () => {
  const { data: communications, error, refetch } = useCommunications(COMMUNICATION_WINDOW);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [composeOpen, setComposeOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const { canPerformAction } = useCapabilities();
  const { hasAnyRole } = useAuth();
  const canManageSettings = canPerformAction("manage_system_settings");
  // Message templates are served by the finance-role-gated
  // /finance/message-templates endpoint (admin/finance/bursar only). Only show
  // the tab to roles the backend will authorize — otherwise communication-only
  // roles (deputy_principal, senior_master) see a panel that only 403s.
  const canManageTemplates = hasAnyRole(["admin", "finance", "bursar"]);

  // Deep-link support: ?action=compose (Principal / Teacher quick actions) opens
  // the compose-message dialog on mount. Clear the param after handling so a
  // refresh / back-nav doesn't re-open it.
  useEffect(() => {
    if (searchParams.get("action") === "compose") {
      setComposeOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete("action");
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // INV-TRUTH-004: this newest-first response is capped; every derived figure
  // names its window and is never presented as a tenant-wide total.
  const totalSent = communications?.reduce((sum, comm) => sum + (comm._count?.sent || 0), 0) || 0;
  const totalFailed = communications?.reduce((sum, comm) => sum + (comm._count?.failed || 0), 0) || 0;
  const totalRecipients = communications?.reduce((sum, comm) => sum + (comm._count?.recipients || 0), 0) || 0;

  // INV-TRUTH-001: a failed communications read cannot become zero sent/failed/recipients.
  if (error) return <ErrorState error={error} retry={() => { void refetch(); }} />;

  return (
    <>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'flex-start', sm: 'center' }, justifyContent: 'space-between', gap: { xs: 2.5, md: 1.5 } }}>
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
        <Box sx={{ display: 'grid', gap: { xs: 2.5, sm: 2 }, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, 1fr)' } }}>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <SendIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Sent ({COMMUNICATION_WINDOW} most recent communications)</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700 }}>{totalSent}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <PeopleIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'success.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Recipients ({COMMUNICATION_WINDOW} most recent communications)</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'success.main' }}>{totalRecipients}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <ChatIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'warning.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Failed ({COMMUNICATION_WINDOW} most recent communications)</Box>
              </Box>
            </CardHeader>
            <CardContent sx={{ p: { md: 3 } }}>
              <Box component="p" sx={{ fontSize: { md: '1.5rem' }, fontWeight: 700, color: 'warning.main' }}>{totalFailed}</Box>
            </CardContent>
          </Card>
          <Card>
            <CardHeader sx={{ pb: { sm: 1 }, p: { md: 3 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.5, sm: 1 } }}>
                <DescriptionIcon sx={{ height: { md: 16 }, width: { md: 16 }, color: 'primary.main' }} />
                <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary' }}>Communications loaded ({COMMUNICATION_WINDOW} maximum)</Box>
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
            {canManageTemplates && <TabsTrigger value="templates" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Templates</TabsTrigger>}
            <TabsTrigger value="recipients" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Recipients</TabsTrigger>
            {canManageSettings && <TabsTrigger value="approvals" sx={{ fontSize: { md: '0.875rem' }, minHeight: { md: '36px' }, px: { md: 1.5 }, flex: 1 }}>Approvals</TabsTrigger>}
          </TabsList>

          <TabsContent value="communications">
            <CommunicationsTab />
          </TabsContent>

        {canManageTemplates && (
          <TabsContent value="templates">
            <MessageTemplates />
          </TabsContent>
        )}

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

      <CreateCommunicationDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
      />
    </>
  );
};

export default Communication;
