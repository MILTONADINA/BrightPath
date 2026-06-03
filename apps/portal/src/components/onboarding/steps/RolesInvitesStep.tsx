import { useState, useEffect } from "react";
import Box from "@mui/material/Box";
import AddIcon from "@mui/icons-material/Add";
import InfoIcon from "@mui/icons-material/Info";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { BulkUserImportDialog } from "@/components/admin/BulkUserImportDialog";
import type { OnboardingStepProps } from "@/types/onboarding";
import { InviteUserWizard } from "./InviteUserWizard";
import {
  getCurrentUserForOnboarding,
  getUserOnboardingContext,
  getDepartments,
  getClassSections,
} from "@/lib/api/onboarding-reference";
import { prodConsole } from "@/lib/production-logger";
import { useInviteManagement } from "./hooks/useInviteManagement";
import { useBulkInvites } from "./hooks/useBulkInvites";
import { ImportedStaffTable } from "./ImportedStaffTable";
import { InvitesList } from "./InvitesList";

export function RolesInvitesStep({
  onNext,
  onSkip,
  correlationId,
}: OnboardingStepProps) {
  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [classes, setClasses] = useState<Array<{ id: string; name: string }>>([]);

  // Extracted hooks
  const {
    invites,
    isSending,
    sentCount,
    sendError,
    addInviteFromWizard,
    removeInvite,
    sendInvites,
  } = useInviteManagement(correlationId);

  const bulkInvites = useBulkInvites(correlationId);

  // Load departments and classes for wizard
  useEffect(() => {
    const loadReferenceData = async () => {
      try {
        const user = await getCurrentUserForOnboarding();
        if (!user) return;

        const context = await getUserOnboardingContext(user.id);
        if (!context?.tenant_id) return;

        const depts = await getDepartments(context.tenant_id);
        setDepartments(depts);

        const cls = await getClassSections(context.tenant_id);
        setClasses(cls);
      } catch (error) {
        prodConsole.error('Failed to load reference data:', error);
      }
    };

    loadReferenceData();
  }, []);

  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Bulk Invitation Section - For imported staff without auth users */}
      <ImportedStaffTable
        importedStaff={bulkInvites.importedStaff}
        selectedUsers={bulkInvites.selectedUsers}
        bulkChannel={bulkInvites.bulkChannel}
        setBulkChannel={bulkInvites.setBulkChannel}
        isSendingBulk={bulkInvites.isSendingBulk}
        bulkProgress={bulkInvites.bulkProgress}
        isLoadingStaff={bulkInvites.isLoadingStaff}
        toggleUser={bulkInvites.toggleUser}
        toggleSelectAll={bulkInvites.toggleSelectAll}
        sendBulkInvites={bulkInvites.sendBulkInvites}
      />

      {/* Manual Invitation Card */}
      <Card>
        <CardHeader>
          <CardTitle>Invite Team Members</CardTitle>
          <CardDescription>
            Add staff members with complete profile information. Multi-step wizard collects the same data as bulk import for consistent profiles.
          </CardDescription>
        </CardHeader>
        <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Show error alert if trying to send without invites */}
          {sendError && invites.length === 0 && (
            <Alert variant="destructive" data-testid="send-error-alert">
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                {sendError}
              </AlertDescription>
            </Alert>
          )}

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, alignItems: 'center', justifyContent: 'center', py: 2 }}>
            <Button
              type="button"
              onClick={() => setWizardOpen(true)}
              size="lg"
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              <AddIcon sx={{ height: 20, width: 20, mr: 1 }} />
              Add team member
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setBulkImportOpen(true)}
              sx={{ width: { xs: '100%', sm: 'auto' } }}
            >
              Bulk Import
            </Button>
          </Box>

          <InvitesList
            invites={invites}
            isSending={isSending}
            sentCount={sentCount}
            sendError={sendError}
            onRemoveInvite={removeInvite}
            onSendInvites={sendInvites}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ pt: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
            {onSkip && (
              <Button
                variant="outline"
                onClick={() => onSkip("Will invite manually")}
              >
                Skip for Now
              </Button>
            )}
            <Button onClick={onNext}>Continue</Button>
          </Box>
        </CardContent>
      </Card>

      {/* Invite User Wizard Dialog */}
      <InviteUserWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onSave={addInviteFromWizard}
        departments={departments}
        classes={classes}
      />

      <BulkUserImportDialog
        open={bulkImportOpen}
        onOpenChange={setBulkImportOpen}
      />
    </Box>
  );
}
