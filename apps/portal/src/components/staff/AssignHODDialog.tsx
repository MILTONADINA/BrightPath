import { useState } from "react";
import Box from "@mui/material/Box";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAssignHOD } from "@/hooks/useHODAssignment";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { fetchEligibleHODStaff } from "@/lib/api/staff";
import { fetchProfileById } from "@/lib/api/profile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface AssignHODDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: {
    id: string;
    name: string;
    head_id: string | null;
  } | null;
}

export function AssignHODDialog({
  open,
  onOpenChange,
  department,
}: AssignHODDialogProps) {
  const { profile } = useAuth();
  const [selectedStaffId, setSelectedStaffId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [showConfirm, setShowConfirm] = useState(false);
  const assignMutation = useAssignHOD();

  // Fetch eligible staff (teachers and academic roles)
  const { data: eligibleStaff = [] } = useQuery({
    queryKey: ["eligible-hod-staff", profile?.school_id],
    queryFn: () => fetchEligibleHODStaff(profile!.school_id!),
    enabled: !!profile?.school_id && open,
  });

  // Get current HOD details
  const { data: currentHOD } = useQuery({
    queryKey: ["current-hod", department?.head_id],
    queryFn: () => fetchProfileById(department!.head_id!),
    enabled: !!department?.head_id && open,
  });

  const handleSubmit = () => {
    if (!department || !selectedStaffId) return;
    setShowConfirm(true);
  };

  const handleConfirm = async () => {
    try {
      if (!department || !selectedStaffId) return;
      // Find the profile_id for the selected staff
      const staff = eligibleStaff.find((s) => s.id === selectedStaffId);
      if (!staff?.profile?.id) return;
      await assignMutation.mutateAsync({
        departmentId: department.id,
        newHodId: staff.profile.id,
        reason: reason || undefined,
      });
      setShowConfirm(false);
      onOpenChange(false);
      setSelectedStaffId("");
      setReason("");
    } catch {
      // useAssignHOD onError already toasts the failure; keep the dialog open
    }
  };

  const selectedStaffName =
    eligibleStaff.find((s) => s.id === selectedStaffId)?.profile?.full_name ||
    "";

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {department?.head_id ? "Change" : "Assign"} Head of Department
            </DialogTitle>
            <DialogDescription>
              {department?.head_id
                ? `Select a new HOD for ${department.name}. The current HOD will immediately lose department access.`
                : `Select a staff member to assign as HOD for ${department?.name}.`}
            </DialogDescription>
          </DialogHeader>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            {currentHOD && (
              <Box sx={{ bgcolor: 'grey.100', borderRadius: 2, p: 1.5 }}>
                <Box component="p" sx={{ fontSize: '0.875rem', fontWeight: 500 }}>Current HOD</Box>
                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                  {currentHOD.full_name}
                </Box>
              </Box>
            )}

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="staff">
                {currentHOD ? "New HOD" : "Select Staff Member"} *
              </Label>
              <Select
                value={selectedStaffId}
                onValueChange={setSelectedStaffId}
              >
                <SelectTrigger id="staff">
                  <SelectValue placeholder="Choose a staff member" />
                </SelectTrigger>
                <SelectContent>
                  {eligibleStaff.map((staff) => (
                    <SelectItem key={staff.id} value={staff.id}>
                      {staff.profile?.full_name} ({staff.profile?.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="reason">Reason (Optional)</Label>
              <Textarea
                id="reason"
                placeholder="Brief note about this assignment"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </Box>
          </Box>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!selectedStaffId || assignMutation.isPending}
            >
              {currentHOD ? "Change" : "Assign"} HOD
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm HOD Assignment</AlertDialogTitle>
            <AlertDialogDescription>
              {currentHOD ? (
                <>
                  This will remove HOD access from{" "}
                  <strong>{currentHOD.full_name}</strong> for{" "}
                  <strong>{department?.name}</strong> immediately and grant it
                  to <strong>{selectedStaffName}</strong>.
                </>
              ) : (
                <>
                  This will grant HOD access to{" "}
                  <strong>{selectedStaffName}</strong> for{" "}
                  <strong>{department?.name}</strong>.
                </>
              )}
              <br />
              <br />
              Both parties will be notified of this change.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => { void handleConfirm(); /* handleConfirm catches its own errors */ }}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
