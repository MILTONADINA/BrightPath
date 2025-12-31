import { useState } from "react";
import CalendarTodayIcon from "@mui/icons-material/CalendarToday";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
import { useToast } from "@/hooks/use-toast";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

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
    queryKey: ["department-staff", departmentId],
    queryFn: async () => {
      if (!departmentId) return [];

      // Get staff in this department
      const { data: staffDeptData, error: staffDeptError } = await supabase
        .from("staff_departments")
        .select("staff_id")
        .eq("department_id", departmentId);

      if (staffDeptError || !staffDeptData) return [];

      const staffIds = staffDeptData.map((sd) => sd.staff_id);
      if (staffIds.length === 0) return [];

      // Get staff profiles
      const { data: staffData, error: staffError } = await supabase
        .from("staff")
        .select("id, profile_id")
        .in("id", staffIds);

      if (staffError || !staffData) return [];

      const profileIds = staffData
        .map((s) => s.profile_id)
        .filter((pid) => pid !== user?.id); // Exclude current user

      if (profileIds.length === 0) return [];

      // Get profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, email")
        .in("id", profileIds);

      if (profilesError) return [];

      return profilesData?.map((p) => ({
        user_id: p.id,
        profiles: p,
      }));
    },
    enabled: !!departmentId && open,
  });

  const createDelegationMutation = useMutation({
    mutationFn: async () => {
      if (!selectedStaff || !selectedPermission) {
        throw new Error("Please select staff and permission");
      }

      const insertData: Record<string, unknown> = {
        department_id: departmentId,
        delegator_id: user?.id,
        delegate_id: selectedStaff,
        permission: selectedPermission,
        notes: notes || null,
      };

      if (profile?.tenant_id) {
        insertData.tenant_id = profile.tenant_id;
      }

      if (expiresAt) {
        insertData.expires_at = expiresAt.toISOString();
      }

      const { error } = await supabase
        .from("department_delegations")
        .insert([insertData]);

      if (error) throw error;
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

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="staff">Staff Member</Label>
            <Select value={selectedStaff} onValueChange={setSelectedStaff}>
              <SelectTrigger id="staff">
                <SelectValue placeholder="Select staff member" />
              </SelectTrigger>
              <SelectContent>
                {departmentStaff?.map((staff: unknown) => (
                  <SelectItem key={staff.user_id} value={staff.user_id}>
                    {staff.profiles.full_name} ({staff.profiles.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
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
          </div>

          <div className="space-y-2">
            <Label>Expiration Date (Optional)</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !expiresAt && "text-muted-foreground"
                  )}
                >
                  <CalendarTodayIcon className="mr-2 h-4 w-4" />
                  {expiresAt ? format(expiresAt, "PPP") : "No expiration"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={expiresAt}
                  onSelect={setExpiresAt}
                  disabled={(date) => date < new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="e.g., While I'm on medical leave"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
            />
          </div>
        </div>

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
