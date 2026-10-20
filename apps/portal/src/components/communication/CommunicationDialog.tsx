import CircularProgress from "@mui/material/CircularProgress";
import SendIcon from "@mui/icons-material/Send";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Box } from "@mui/material";
import type { CommunicationWithDetails } from "@/hooks/useCommunication";
import { useCommunicationDialog, getCommunicationIcon } from "./hooks/useCommunicationDialog";
import { CommunicationComposeForm } from "./CommunicationComposeForm";
import { CommunicationRecipientSelect } from "./CommunicationRecipientSelect";
import { CommunicationViewOnly, CommunicationReview } from "./CommunicationHistory";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface CreateCommunicationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  communication?: CommunicationWithDetails;
  isViewOnly?: boolean;
  initialMessage?: {
    parentId: string;
    subject?: string;
    body?: string;
    recipientType?: "students" | "parents" | "staff";
  };
}

export function CreateCommunicationDialog({
  open,
  onOpenChange,
  communication,
  isViewOnly = false,
  initialMessage,
}: CreateCommunicationDialogProps) {
  const hook = useCommunicationDialog({
    open,
    onOpenChange,
    communication,
    isViewOnly,
    initialMessage,
  });
  const submitError =
    hook.createMutation.error ??
    hook.addRecipientsMutation.error ??
    hook.sendMutation.error;
  const isSubmitting =
    hook.createMutation.isPending ||
    hook.addRecipientsMutation.isPending ||
    hook.sendMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sx={{ maxWidth: '4xl', maxHeight: '90vh', overflowY: 'auto', width: { sm: '100%' }, p: { md: 3 } }}>
        <DialogHeader>
          <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: { sm: 1 }, fontSize: { md: '1.125rem' } }}>
            <Box component="span" sx={{ fontSize: { sm: '1.25rem' } }}>{getCommunicationIcon(hook.formData.type)}</Box>
            <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isViewOnly ? "View Communication" : communication ? "Edit Communication" : "Create Communication"}</Box>
          </DialogTitle>
          <DialogDescription sx={{ fontSize: { sm: '0.875rem' } }}>
            {isViewOnly
              ? "View communication details and recipients"
              : "Create a new communication to send to students, parents, or staff"
            }
          </DialogDescription>
        </DialogHeader>

        {isViewOnly ? (
          <CommunicationViewOnly communication={communication} />
        ) : (
          <form onSubmit={(e) => { void hook.handleSubmit(e); }}>
            <Box sx={{ display: { md: 'flex' }, flexDirection: { md: 'column' }, gap: { md: 3 }, py: { sm: 2 } }}>
              {hook.step === 1 && (
                <CommunicationComposeForm
                  formData={hook.formData}
                  setFormData={hook.setFormData}
                />
              )}

              {hook.step === 2 && (
                <CommunicationRecipientSelect
                  formData={hook.formData}
                  recipientTab={hook.recipientTab}
                  setRecipientTab={hook.setRecipientTab}
                  searchQuery={hook.searchQuery}
                  setSearchQuery={hook.setSearchQuery}
                  selectedClass={hook.selectedClass}
                  setSelectedClass={hook.setSelectedClass}
                  selectedDepartment={hook.selectedDepartment}
                  setSelectedDepartment={hook.setSelectedDepartment}
                  classes={hook.classes}
                  departments={hook.departments}
                  getTotalRecipients={hook.getTotalRecipients}
                  getFilteredStudents={hook.getFilteredStudents}
                  getFilteredParents={hook.getFilteredParents}
                  getFilteredStaff={hook.getFilteredStaff}
                  handleRecipientChange={hook.handleRecipientChange}
                  handleSelectAll={hook.handleSelectAll}
                  handleSelectByClass={(e) => { void hook.handleSelectByClass(e); }}
                  handleSelectByDepartment={(e) => { void hook.handleSelectByDepartment(e); }}
                />
              )}

              {hook.step === 3 && (
                <CommunicationReview
                  formData={hook.formData}
                  setStep={hook.setStep}
                  getTotalRecipients={hook.getTotalRecipients}
                  getRecipientDetails={hook.getRecipientDetails}
                />
              )}
            </Box>

            <DialogFooter>
              {submitError && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {submitError instanceof Error ? submitError.message : "Communication could not be sent."}
                  </AlertDescription>
                </Alert>
              )}
              {hook.step === 1 && (
                <>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => hook.setStep(2)}
                    disabled={!hook.formData.body.trim()}
                  >
                    Next: Select Recipients
                  </Button>
                </>
              )}
              {hook.step === 2 && (
                <>
                  <Button type="button" variant="outline" onClick={() => hook.setStep(1)}>
                    Back to Message
                  </Button>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    onClick={() => hook.setStep(3)}
                    disabled={hook.getTotalRecipients() === 0}
                  >
                    Review &amp; Confirm
                  </Button>
                </>
              )}
              {hook.step === 3 && (
                <>
                  <Button type="button" variant="outline" onClick={() => hook.setStep(2)}>
                    Back to Recipients
                  </Button>
                  <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSubmitting || hook.getTotalRecipients() === 0}
                  >
                    {isSubmitting && (
                      <CircularProgress size={16} sx={{ mr: 1 }} />
                    )}
                    <SendIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Send Communication
                  </Button>
                </>
              )}
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
