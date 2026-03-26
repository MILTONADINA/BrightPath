import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DescriptionIcon from "@mui/icons-material/Description";
import LaptopIcon from "@mui/icons-material/Laptop";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import { MFASetup } from "@/components/mfa/MFASetup";
import { AuditLogViewer } from "@/components/security/AuditLogViewer";
import { SecurityEventsList } from "@/components/security/SecurityEventsList";
import { ActiveSessionsList } from "@/components/security/ActiveSessionsList";
import Box from "@mui/material/Box";

export default function SecurityDashboard() {
  return (
    <Box sx={{ px: { sm: 2 }, py: { sm: 4 } ,  maxWidth: '72rem', mx: 'auto', px: 3, py: 5 }}>
      <Box sx={{ mb: { sm: 3 } ,  mb: 4 }}>
        <Box component="h1" sx={{ fontSize: { sm: '1.875rem' }, fontWeight: 700, display: 'flex', alignItems: 'center', gap: { sm: 1 } }}>
          <SecurityIcon sx={{ height: { sm: 32 }, width: { sm: 32 } }} />
          Security Dashboard
        </Box>
        <Box component="p" sx={{ fontSize: { sm: '1rem' }, color: 'text.secondary', mt: { sm: 1 } }}>
          Manage authentication, monitor activity, and review security events
        </Box>
      </Box>

      <Tabs defaultValue="mfa" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 3 } }}>
        <TabsList sx={{ display: 'grid', width: '100%', gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <TabsTrigger value="mfa" sx={{ minHeight: { sm: '44px' } }}>
            <SecurityIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>MFA</Box>
          </TabsTrigger>
          <TabsTrigger value="sessions" sx={{ minHeight: { sm: '44px' } }}>
            <LaptopIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>Sessions</Box>
          </TabsTrigger>
          <TabsTrigger value="events" sx={{ minHeight: { sm: '44px' } }}>
            <WarningIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>Events</Box>
          </TabsTrigger>
          <TabsTrigger value="audit" sx={{ minHeight: { sm: '44px' } }}>
            <DescriptionIcon sx={{ height: { sm: 16 }, width: { sm: 16 }, mr: { sm: 1 } }} />
            <Box component="span" sx={{ display: { sm: 'inline' } }}>Audit</Box>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mfa" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
          <MFASetup />
        </TabsContent>

        <TabsContent value="sessions" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
          <ActiveSessionsList />
        </TabsContent>

        <TabsContent value="events" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
          <SecurityEventsList />
        </TabsContent>

        <TabsContent value="audit" sx={{ display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
          <AuditLogViewer />
        </TabsContent>
      </Tabs>
    </Box>
  );
}
