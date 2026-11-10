import { CLIENT_ROW_EXPORT_ADMITTED } from "@/lib/release/clientRowExport";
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
import { useFeeProfiles, useDeleteFeeProfile, useFeeStats } from "@/hooks/useFees";
import { CreateFeeProfileDialog } from "./FeeProfileDialog";
import type { FeeProfile } from "@/types/database";
import { ConfirmationDialog } from "@/components/ui/confirmation-dialog";
import { Box } from "@mui/material";
import { formatFeeAggregate, resolveNamedFeeCurrency } from "@/lib/fee-currency";

export function FeeProfilesTab() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProfile, setEditingProfile] = useState<FeeProfile | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });

  const { data: feeProfiles, isLoading } = useFeeProfiles();
  const { data: feeStats } = useFeeStats();
  const deleteMutation = useDeleteFeeProfile();
  // INV-MONEY-001: fee_structures inherits the tenant ledger unit; it is not universally KES.
  const feeCurrency = resolveNamedFeeCurrency(feeStats?.currency);

  const handleEdit = (profile: FeeProfile) => {
    setEditingProfile(profile);
    setIsDialogOpen(true);
  };

  const handleDelete = (id: string) => {
    setDeleteConfirmation({ open: true, id });
  };

  const confirmDelete = async () => {
    if (deleteConfirmation.id) {
      try {
        await deleteMutation.mutateAsync(deleteConfirmation.id);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Failed to delete fee profile");
      }
    }
  };

  const handleExport = async () => {
    try {
      if (!feeProfiles || feeProfiles.length === 0) {
        toast.error("No fee profiles to export");
        return;
      }
      await exportFeeProfiles(feeProfiles);
      toast.success(`Exported ${feeProfiles.length} fee profiles`);
    } catch {
      toast.error("Failed to export fee profiles");
    }
  };

  return (
    <>
      <Card>
        <CardHeader sx={{ p: { md: 3 } }}>
          <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: { md: 1 } }}>
            <CardTitle sx={{ fontSize: { md: '1.125rem' } }}>Fee Profiles</CardTitle>
            <Box sx={{ display: 'flex', flexDirection: { sm: 'row' }, gap: { sm: 1 }, width: { sm: 'auto' } }}>
              {CLIENT_ROW_EXPORT_ADMITTED && (
                <Button
                  variant="outline"
                  onClick={() => { void handleExport(); }}
                  disabled={!feeProfiles || feeProfiles.length === 0}
                  sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
                >
                  <DownloadIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                  Export
                </Button>
              )}
              <Button onClick={() => {
                setEditingProfile(null);
                setIsDialogOpen(true);
              }}
              sx={{ width: { sm: 'auto' }, minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}
              >
                <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                Create Fee Profile
              </Button>
            </Box>
          </Box>
        </CardHeader>
        <CardContent sx={{ p: { md: 3 } }}>
          {isLoading ? (
            <Box sx={{ textAlign: 'center', py: { md: 4 } }}>
              <Box component="p" sx={{ fontSize: { md: '1rem' }, color: 'text.secondary' }}>Loading...</Box>
            </Box>
          ) : !feeProfiles || feeProfiles.length === 0 ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: { md: 6 }, textAlign: 'center' }}>
              <AttachMoneyIcon sx={{ height: { md: 48 }, width: { md: 48 }, color: 'text.secondary', mb: { md: 2 } }} />
              <Box component="h3" sx={{ fontSize: { md: '1.125rem' }, fontWeight: 600, mb: { sm: 1 } }}>No Fee Profiles</Box>
              <Box component="p" sx={{ fontSize: { md: '0.875rem' }, color: 'text.secondary', mb: { md: 2 }, maxWidth: 'md' }}>
                Create fee profiles to generate invoices for students
              </Box>
              <Button onClick={() => setIsDialogOpen(true)} sx={{ minHeight: { md: '40px' }, fontSize: { md: '0.875rem' } }}>
                <AddIcon sx={{ mr: { sm: 1 }, height: { md: 16 }, width: { md: 16 } }} />
                Create Fee Profile
              </Button>
            </Box>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Grade</TableHead>
                  <TableHead>Billing Frequency</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {feeProfiles.map((profile: FeeProfile) => (
                  <TableRow key={profile.id}>
                    <TableCell sx={{ fontWeight: 500 }}>{profile.name}</TableCell>
                    <TableCell>{formatFeeAggregate(profile.amount, feeCurrency)}</TableCell>
                    <TableCell>
                      {profile.grade_levels?.name || (profile.grade_level_id ? "—" : "All grades")}
                    </TableCell>
                    <TableCell sx={{ textTransform: "capitalize" }}>
                      {profile.billing_frequency.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell>
                      <Badge variant={profile.is_mandatory ? "default" : "secondary"}>
                        {profile.is_mandatory ? "Mandatory" : "Optional"}
                      </Badge>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Edit ${profile.name}`}
                          onClick={() => handleEdit(profile)}
                        >
                          <EditIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${profile.name}`}
                          onClick={() => handleDelete(profile.id)}
                        >
                          <DeleteIcon sx={{ height: 16, width: 16 }} />
                        </Button>
                      </Box>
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
        currencyCode={feeCurrency.kind === "single" ? feeCurrency.currency : null}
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
