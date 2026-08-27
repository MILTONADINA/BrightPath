/** Sub-components for FeeProfiles page: table and dialog. */
import CircularProgress from "@mui/material/CircularProgress";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import LabelIcon from "@mui/icons-material/Label";
import SearchIcon from "@mui/icons-material/Search";
import { FeeStructure } from "@/hooks/useFees";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { feeCurrencyUnitLabel, formatFeeAggregate, type FeeCurrencyResolution } from "@/lib/fee-currency";
import { isExactMoneyAtLeast } from "@/lib/exact-money";
import Box from "@mui/material/Box";
import type { CreateFeeStructureInput } from "@/lib/api/financial/types";
import { isFeeProfileCategory, isFeeProfileFrequency } from "@/components/fees/fee-profile-dialog-options";

export interface FeeStructureForm {
  name: string;
  amount: string; // INV-MONEY-002: exact decimal string on the wire, never a float
  category: CreateFeeStructureInput["category"];
  billing_frequency: CreateFeeStructureInput["billing_frequency"];
  academic_year_id: string;
  is_active: boolean;
  is_mandatory: boolean;
}

interface FeeStructureTableProps {
  isLoading: boolean;
  filteredStructures?: FeeStructure[];
  feeCurrency: FeeCurrencyResolution;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onEdit: (structure: FeeStructure) => void;
  onDelete: (id: string) => void;
}

export function FeeStructureTable({
  isLoading,
  filteredStructures,
  feeCurrency,
  searchQuery,
  setSearchQuery,
  onEdit,
  onDelete,
}: FeeStructureTableProps) {
  return (
    <Card>
      <CardHeader>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <LabelIcon sx={{ height: 20, width: 20 }} />
              Fee Structures
            </CardTitle>
            <CardDescription>Manage tuition, boarding, and other fees</CardDescription>
          </div>
          <Box sx={{ position: 'relative', width: '256px' }}>
            <SearchIcon sx={{ position: 'absolute', top: 10, left: 8, fontSize: 16, color: 'text.secondary' }} />
            <Input
              placeholder="Search fees..."
              sx={{ pl: 4 }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </Box>
        </Box>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress size={32} /></Box>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Frequency</TableHead>
                <TableHead>Details</TableHead>
                <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredStructures?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>
                    No fee structures found. Create one to get started.
                  </TableCell>
                </TableRow>
              ) : (
                filteredStructures?.map((structure) => (
                  <TableRow key={structure.id}>
                    <TableCell sx={{ fontWeight: 500 }}>
                      {structure.name}
                      {!structure.is_active && <Badge variant="secondary" sx={{ ml: 1 }}>Inactive</Badge>}
                    </TableCell>
                    {/* INV-MONEY-001: the parent resolves the tenant unit; never default this Decimal fee to KES. */}
                    <TableCell>{formatFeeAggregate(structure.amount, feeCurrency)}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{structure.category}</TableCell>
                    <TableCell sx={{ textTransform: 'capitalize' }}>{structure.billing_frequency.replace('_', ' ')}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        {structure.is_mandatory && <Badge variant="outline">Mandatory</Badge>}
                      </Box>
                    </TableCell>
                    <TableCell sx={{ textAlign: 'right' }}>
                      <Button variant="ghost" size="icon" aria-label={`Edit ${structure.name}`} onClick={() => onEdit(structure)}>
                        <EditIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label={`Delete ${structure.name}`} sx={{ color: 'error.main' }} onClick={() => onDelete(structure.id)}>
                        <DeleteIcon sx={{ height: 16, width: 16 }} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

interface FeeStructureDialogProps {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  editingId: string | null;
  formData: FeeStructureForm;
  setFormData: (data: FeeStructureForm) => void;
  onSubmit: (e: React.FormEvent) => void;
  isBusy: boolean;
  feeCurrency?: FeeCurrencyResolution;
  academicYears?: Array<{ id: string; name: string; is_current?: boolean }>;
}

export function FeeStructureDialog({
  isOpen,
  setIsOpen,
  editingId,
  formData,
  setFormData,
  onSubmit,
  isBusy,
  feeCurrency,
  academicYears,
}: FeeStructureDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editingId ? "Edit Fee Structure" : "Create Fee Structure"}</DialogTitle>
          <DialogDescription>Define the details for this fee.</DialogDescription>
        </DialogHeader>
        <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Academic Year</Label>
            <Select
              value={formData.academic_year_id}
              onValueChange={(val) => setFormData({ ...formData, academic_year_id: val })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select Year" />
              </SelectTrigger>
              <SelectContent>
                {academicYears?.map(year => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} {year.is_current && "(Current)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Name</Label>
            <Input
              placeholder="e.g. Term 1 Tuition"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {/* INV-MONEY-001: editing a fee without its resolved unit is not an honest money control. */}
              <Label>Amount ({feeCurrencyUnitLabel(feeCurrency)})</Label>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={formData.amount}
                onChange={e => setFormData({ ...formData, amount: e.target.value })}
                aria-invalid={!isExactMoneyAtLeast(formData.amount, "0.01")}
                required
              />
              {!isExactMoneyAtLeast(formData.amount, "0.01") && (
                <Box component="p" sx={{ m: 0, fontSize: '0.75rem', color: 'error.main' }}>
                  Amount must be at least 0.01
                </Box>
              )}
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label>Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => {
                  if (isFeeProfileCategory(value)) {
                    setFormData({ ...formData, category: value });
                  }
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="tuition">Tuition</SelectItem>
                  <SelectItem value="boarding">Boarding</SelectItem>
                  <SelectItem value="transport">Transport</SelectItem>
                  <SelectItem value="activity">Activity</SelectItem>
                  <SelectItem value="lunch">Lunch</SelectItem>
                  <SelectItem value="miscellaneous">Miscellaneous</SelectItem>
                </SelectContent>
              </Select>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Label>Billing Frequency</Label>
            <Select
              value={formData.billing_frequency}
              onValueChange={(value) => {
                if (isFeeProfileFrequency(value)) {
                  setFormData({ ...formData, billing_frequency: value });
                }
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="one_time">One Time</SelectItem>
                <SelectItem value="per_term">Per Term</SelectItem>
                <SelectItem value="annual">Annual</SelectItem>
              </SelectContent>
            </Select>
          </Box>

          <Box sx={{ display: 'flex', gap: 3, pt: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Checkbox
                id="is_mandatory"
                aria-label="Mark fee as mandatory"
                checked={formData.is_mandatory}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_mandatory: checked === true })
                }
                sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
              />
              <Label htmlFor="is_mandatory" sx={{ cursor: 'pointer' }}>Mandatory</Label>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Checkbox
                id="is_active"
                aria-label="Mark fee as active"
                checked={formData.is_active}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_active: checked === true })
                }
                sx={{ height: 16, width: 16, borderRadius: 1, borderColor: 'divider' }}
              />
              <Label htmlFor="is_active" sx={{ cursor: 'pointer' }}>Active</Label>
            </Box>
          </Box>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isBusy}>
              {isBusy && <CircularProgress size={16} sx={{ mr: 1 }} />}
              {editingId ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
