import { useState } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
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
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("staff")
        .select(
          `
          id,
          profile:profile_id(
            id,
            full_name,
            email
          ),
          user_roles!inner(role)
        `
        )
        .eq("profile.school_id", profile.school_id)
        .in("user_roles.role", ["teacher", "hod", "exam_officer"]);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id && open,
  });

  // Get current HOD details
  const { data: currentHOD } = useQuery({
    queryKey: ["current-hod", department?.head_id],
    queryFn: async () => {
      if (!department?.head_id) return null;

      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name")
        .eq("id", department.head_id)
        .single();

      if (error) throw error;
      return data;
    },
    enabled: !!department?.head_id && open,
  });

  const handleSubmit = () => {
    if (!department || !selectedStaffId) return;
    setShowConfirm(true);
  };

  const handleConfirm = async () => {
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

          <div className="space-y-4 py-4">
            {currentHOD && (
              <div className="rounded-lg bg-muted p-3">
                <p className="text-sm font-medium">Current HOD</p>
                <p className="text-sm text-muted-foreground">
                  {currentHOD.full_name}
                </p>
              </div>
            )}

            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">Reason (Optional)</Label>
              <Textarea
                id="reason"
                placeholder="Brief note about this assignment"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>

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
            <AlertDialogAction onClick={handleConfirm}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
