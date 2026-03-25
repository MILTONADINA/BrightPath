import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  fetchDepartmentStaffForDelegation,
  createDelegationSimple,
} from "@/lib/api/hod";
import { useAuth } from "@/contexts/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/useToast";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { Box } from "@mui/material";

type AddDelegationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  departmentId: string;
};

const PERMISSIONS = [
  { value: "verify_grades", label: "Verify Grades" },
  { value: "approve_courses", label: "Approve Courses" },
  { value: "send_communications", label: "Send Communications" },
  { value: "view_reports", label: "View Reports" },
  { value: "manage_staff", label: "Manage Staff" },
];

export function AddDelegationDialog({
  open,
  onOpenChange,
  departmentId,
}: AddDelegationDialogProps) {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedStaff, setSelectedStaff] = useState<string>("");
  const [selectedPermission, setSelectedPermission] = useState<string>("");
  const [expiresAt, setExpiresAt] = useState<Date | undefined>(undefined);
  const [notes, setNotes] = useState("");

  // Fetch department staff (excluding HOD)
  const { data: departmentStaff } = useQuery({
    queryKey: ["department-staff-delegation", departmentId],
    queryFn: () => {
      if (!departmentId) return [];
      return fetchDepartmentStaffForDelegation(departmentId);
    },
    enabled: !!departmentId && open,
  });

  const createDelegationMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStaff || !selectedPermission) {
        throw new Error("Please select staff and permission");
      }

      await createDelegationSimple({
        departmentId,
        delegateId: selectedStaff,
        permission: selectedPermission,
        expiresAt: expiresAt ? expiresAt.toISOString() : null,
        notes: notes || null,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["department-delegations"] });
      toast({
        title: "Delegation created",
        description: "Permission granted successfully.",
      });
      onOpenChange(false);
      resetForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setSelectedStaff("");
    setSelectedPermission("");
    setExpiresAt(undefined);
    setNotes("");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Delegation</DialogTitle>
          <DialogDescription>
            Grant a department permission to another staff member
          </DialogDescription>
        </DialogHeader>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="staff">Staff Member</Label>
            <Select value={selectedStaff} onValueChange={setSelectedStaff}>
              <SelectTrigger id="staff">
                <SelectValue placeholder="Select staff member" />
              </SelectTrigger>
              <SelectContent>
                {departmentStaff?.map((staff) => (
                  <SelectItem key={staff.user_id} value={staff.user_id}>
                    {staff.profiles.full_name} ({staff.profiles.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="permission">Permission</Label>
            <Select value={selectedPermission} onValueChange={setSelectedPermission}>
              <SelectTrigger id="permission">
                <SelectValue placeholder="Select permission" />
              </SelectTrigger>
              <SelectContent>
                {PERMISSIONS.map((perm) => (
                  <SelectItem key={perm.value} value={perm.value}>
                    {perm.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Expiration Date (Optional)</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                >
                  <CalendarTodayIcon sx={{ mr: 1, height: 16, width: 16 }} />
                  {expiresAt ? format(expiresAt, "PPP") : "No expiration"}
                </Button>
              </PopoverTrigger>
              <PopoverContent sx={{ width: 'auto', p: 0 }} align="start">
                <Calendar
                  mode="single"
                  selected={expiresAt}
                  onSelect={setExpiresAt}
                  disabled={(date) => date < new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="e.g., While I'm on medical leave"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </Box>
        </Box>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={() => createDelegationMutation.mutate()}
            disabled={createDelegationMutation.isPending || !selectedStaff || !selectedPermission}
          >
            Grant Permission
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
