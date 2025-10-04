import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Pencil, Trash2, DollarSign, Download } from "lucide-react";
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

export function FeeProfilesTab() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FeeProfile | null>(null);

  const { data: feeProfiles, isLoading } = useFeeProfiles();
  const deleteMutation = useDeleteFeeProfile();

  const handleEdit = (profile: FeeProfile) => {
    setEditingProfile(profile);
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this fee profile?")) {
      await deleteMutation.mutateAsync(id);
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
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Fee Profiles</CardTitle>
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleExport}
                disabled={!feeProfiles || feeProfiles.length === 0}
              >
                <Download className="mr-2 h-4 w-4" />
                Export
              </Button>
              <Button onClick={() => {
                setEditingProfile(null);
                setIsDialogOpen(true);
              }}>
                <Plus className="mr-2 h-4 w-4" />
                Create Fee Profile
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div>Loading...</div>
          ) : !feeProfiles || feeProfiles.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <DollarSign className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No Fee Profiles</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Create fee profiles to generate invoices for students
              </p>
              <Button onClick={() => setIsDialogOpen(true)}>
                <Plus className="mr-2 h-4 w-4" />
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
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(profile.id)}
                        >
                          <Trash2 className="h-4 w-4" />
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
        feeProfile={editingProfile}
      />
    </>
  );
}
