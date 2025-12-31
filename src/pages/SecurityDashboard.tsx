import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import DescriptionIcon from "@mui/icons-material/Description";
import LaptopIcon from "@mui/icons-material/Laptop";
import SecurityIcon from "@mui/icons-material/Security";
import WarningIcon from "@mui/icons-material/Warning";
import { MFASetup } from "@/components/mfa/MFASetup";
import { AuditLogViewer } from "@/components/security/AuditLogViewer";
import { SecurityEventsList } from "@/components/security/SecurityEventsList";
import { ActiveSessionsList } from "@/components/security/ActiveSessionsList";

export default function SecurityDashboard() {
  return (
    <div className="container mx-auto px-6 sm:px-4 py-10 sm:py-8 max-w-6xl">
      <div className="mb-8 sm:mb-6">
        <h1 className="text-5xl sm:text-3xl font-bold flex items-center gap-4 sm:gap-2">
          <SecurityIcon className="h-12 w-12 sm:h-8 sm:w-8" />
          Security Dashboard
        </h1>
        <p className="text-xl sm:text-base text-muted-foreground mt-3 sm:mt-2">
          Manage authentication, monitor activity, and review security events
        </p>
      </div>

      <Tabs defaultValue="mfa" className="space-y-8 sm:space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="mfa" className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
            <SecurityIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            <span className="hidden sm:inline">MFA</span>
          </TabsTrigger>
          <TabsTrigger value="sessions" className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
            <LaptopIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            <span className="hidden sm:inline">Sessions</span>
          </TabsTrigger>
          <TabsTrigger value="events" className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
            <WarningIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            <span className="hidden sm:inline">Events</span>
          </TabsTrigger>
          <TabsTrigger value="audit" className="touch-manipulation min-h-[56px] sm:min-h-[44px]">
            <DescriptionIcon className="h-6 w-6 sm:h-4 sm:w-4 mr-3 sm:mr-2" />
            <span className="hidden sm:inline">Audit</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mfa" className="space-y-6 sm:space-y-4">
          <MFASetup />
        </TabsContent>

        <TabsContent value="sessions" className="space-y-6 sm:space-y-4">
          <ActiveSessionsList />
        </TabsContent>

        <TabsContent value="events" className="space-y-6 sm:space-y-4">
          <SecurityEventsList />
        </TabsContent>

        <TabsContent value="audit" className="space-y-6 sm:space-y-4">
          <AuditLogViewer />
        </TabsContent>
      </Tabs>
    </div>
  );
}
