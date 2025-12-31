import { useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import EditIcon from "@mui/icons-material/Edit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { exportFeeProfiles } from "@/lib/exportUtils";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useFeeProfiles, useDeleteFeeProfile } from "@/hooks/useFees";
import { CreateFeeProfileDialog } from "./FeeProfileDialog";
import type { FeeProfile } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";

export function FeeProfilesTab() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FeeProfile | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: feeProfiles, isLoading } = useFeeProfiles();
  const deleteMutation = useDeleteFeeProfile();

  const handleEdit = (profile: FeeProfile) => {
    setEditingProfile(profile);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      await deleteMutation.mutateAsync(deleteConfirmation.id);
    }
  };

  const handleExport = () => {
    try {
      if (!feeProfiles || feeProfiles.length === 0) {
        toast.error("No fee profiles to export");
        return;
      }
      exportFeeProfiles(feeProfiles);
      toast.success(`Exported ${feeProfiles.length} fee profiles`);
    } catch (error) {
      toast.error("Failed to export fee profiles");
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="p-6 sm:p-5 md:p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 sm:gap-3 md:gap-2">
            <CardTitle className="text-2xl sm:text-xl md:text-lg">Fee Profiles</CardTitle>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-2 w-full sm:w-auto">
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={!feeProfiles || feeProfiles.length === 0}
                className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
              >
                <DownloadIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                Export
              </Button>
              <Button onClick={() => {
                setEditingProfile(null);
                setIsDialogOpen(true);
              }}
              className="w-full sm:w-auto min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation"
              >
                <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                Create Fee Profile
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6 sm:p-5 md:p-6">
          {isLoading ? (
            <div className="text-center py-12 sm:py-10 md:py-8">
              <p className="text-xl sm:text-lg md:text-base text-muted-foreground">Loading...</p>
            </div>
          ) : !feeProfiles || feeProfiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 sm:py-14 md:py-12 text-center">
              <AttachMoneyIcon className="h-20 w-20 sm:h-16 sm:w-16 md:h-12 md:w-12 text-muted-foreground mb-6 sm:mb-5 md:mb-4" />
              <h3 className="text-2xl sm:text-xl md:text-lg font-semibold mb-3 sm:mb-2">No Fee Profiles</h3>
              <p className="text-base sm:text-sm md:text-sm text-muted-foreground mb-6 sm:mb-5 md:mb-4 max-w-md">
                Create fee profiles to generate invoices for students
              </p>
              <Button onClick={() => setIsDialogOpen(true)} className="min-h-[56px] sm:min-h-[48px] md:min-h-[40px] text-lg sm:text-base md:text-sm touch-manipulation">
                <AddIcon className="mr-3 sm:mr-2 h-6 w-6 sm:h-5 sm:w-5 md:h-4 md:w-4" />
                Create Fee Profile
              </Button>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Term</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeProfiles.map((profile: FeeProfile) => (
                  <TableRow key={profile.id}>
                    <TableCell className="font-medium">{profile.name}</TableCell>
                    <TableCell>KES {Number(profile.amount).toLocaleString()}</TableCell>
                    <TableCell>All Classes</TableCell>
                    <TableCell>All Terms</TableCell>
                    <TableCell>
                      <Badge variant={profile.is_mandatory ? "default" : "secondary"}>
                        {profile.is_mandatory ? "Mandatory" : "Optional"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(profile)}
                        >
                          <EditIcon className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(profile.id)}
                        >
                          <DeleteIcon className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CreateFeeProfileDialog
        open={isDialogOpen}
        onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) setEditingProfile(null);
        }}
        feeProfile={editingProfile || undefined}
      />

      <ConfirmationDialog
        open={deleteConfirmation.open}
        onOpenChange={(open) => setDeleteConfirmation({ open, id: deleteConfirmation.id })}
        title="Delete Fee Profile"
        description="Are you sure you want to delete this fee profile? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={confirmDelete}
      />
    </>
  );
}
