import { useCallback, useState, useEffect } from "react";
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
import type { OnboardingStepProps } from "@/types/onboarding";
import { InviteUserWizard } from "./InviteUserWizard";
import {
  getDepartments,
} from "@/lib/api/onboarding-reference";
import { prodConsole } from "@/lib/production-logger";
import { useInviteManagement } from "./hooks/useInviteManagement";
import { InvitesList } from "./InvitesList";
import { useAuth } from "@/contexts/AuthContext";
import { getGrantableStaffRoleOptions } from "@/lib/constants/roles";

export function RolesInvitesStep({
  onNext,
  onSkip,
  correlationId,
}: OnboardingStepProps) {
  // Wizard state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [departments, setDepartments] = useState<Array<{ id: string; name: string }>>([]);
  const [departmentsState, setDepartmentsState] = useState<"loading" | "ready" | "error">("loading");
  const { roles, hasRole } = useAuth();
  const canCreateStaff = hasRole("admin") || hasRole("school_admin");
  const roleOptions = getGrantableStaffRoleOptions(roles.map(({ role }) => role));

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

  const loadReferenceData = useCallback(async () => {
    setDepartmentsState("loading");
    try {
      const depts = await getDepartments();
      setDepartments(depts);
      setDepartmentsState("ready");
    } catch (error) {
      prodConsole.error('Failed to load reference data:', error);
      setDepartments([]);
      setDepartmentsState("error");
    }
  }, []);

  useEffect(() => {
    if (canCreateStaff) void loadReferenceData();
  }, [canCreateStaff, loadReferenceData]);

  return (
    <Box sx={{ maxWidth: '56rem', mx: 'auto', display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Manual Invitation Card */}
      <Card>
        <CardHeader>
          <CardTitle>Invite Team Members</CardTitle>
          <CardDescription>
            Provision staff records, tenant roles, and secure account invitations together.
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

          {canCreateStaff ? (
            <>
              {departmentsState === "error" && (
                <Alert variant="destructive">
                  <InfoIcon sx={{ height: 16, width: 16 }} />
                  <AlertDescription>
                    Departments could not be loaded. Staff provisioning is paused so an outage cannot be recorded as “no department”.
                    <Button type="button" variant="outline" onClick={() => void loadReferenceData()} sx={{ ml: 1 }}>
                      Retry departments
                    </Button>
                  </AlertDescription>
                </Alert>
              )}
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>
                <Button
                  type="button"
                  onClick={() => setWizardOpen(true)}
                  disabled={departmentsState !== "ready"}
                  size="lg"
                  sx={{ width: { xs: '100%', sm: 'auto' } }}
                >
                  <AddIcon sx={{ height: 20, width: 20, mr: 1 }} />
                  Add staff member
                </Button>
              </Box>

              <InvitesList
                invites={invites}
                isSending={isSending}
                sentCount={sentCount}
                sendError={sendError}
                onRemoveInvite={removeInvite}
                onSendInvites={() => { void sendInvites(); }}
              />
            </>
          ) : (
            <Alert>
              <InfoIcon sx={{ height: 16, width: 16 }} />
              <AlertDescription>
                Staff provisioning is available to a school administrator after setup.
              </AlertDescription>
            </Alert>
          )}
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
      {canCreateStaff && departmentsState === "ready" && (
        <InviteUserWizard
          open={wizardOpen}
          onClose={() => setWizardOpen(false)}
          onSave={addInviteFromWizard}
          departments={departments}
          roleOptions={roleOptions}
        />
      )}
    </Box>
  );
}
