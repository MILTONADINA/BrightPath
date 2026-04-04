import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Box } from "@mui/material";
import { TermFormData } from "@/types/database";

interface AcademicYear {
  id: string;
  name: string;
}

interface TermFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTerm: boolean;
  formData: TermFormData;
  setFormData: (data: TermFormData) => void;
  onSubmit: (e: React.FormEvent) => void;
  academicYears: AcademicYear[] | undefined;
  isPending: boolean;
}

export function TermFormDialog({
  open,
  onOpenChange,
  editingTerm,
  formData,
  setFormData,
  onSubmit,
  academicYears,
  isPending,
}: TermFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editingTerm ? "Edit Term" : "Add Term"}
          </DialogTitle>
          <DialogDescription>
            {editingTerm
              ? "Update the term details"
              : "Create a new term for an academic year"}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="academic_year_id">Academic Year *</Label>
              <Select
                value={formData.academic_year_id}
                onValueChange={(value) =>
                  setFormData({ ...formData, academic_year_id: value })
                }
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select academic year" />
                </SelectTrigger>
                <SelectContent>
                  {academicYears?.map((year) => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Box>

            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="name">Term Name *</Label>
              <Input
                id="name"
                name="term-name"
                placeholder="e.g., Term 1, First Term"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                required
                aria-label="Term name"
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Enter a name for this term (e.g., Term 1, First Term)</Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="term_number">Term Number *</Label>
              <Select
                value={formData.number.toString()}
                onValueChange={(value) =>
                  setFormData({ ...formData, number: parseInt(value) })
                }
                required
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1</SelectItem>
                  <SelectItem value="2">2</SelectItem>
                  <SelectItem value="3">3</SelectItem>
                  <SelectItem value="4">4</SelectItem>
                </SelectContent>
              </Select>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="start_date">Start Date *</Label>
              <Input
                id="start_date"
                type="date"
                value={formData.start_date}
                onChange={(e) =>
                  setFormData({ ...formData, start_date: e.target.value })
                }
                min="2020-01-01"
                max="2050-12-31"
                sx={{ '&::-webkit-calendar-picker-indicator': { filter: (theme) => theme.palette.mode === 'dark' ? 'invert(1)' : 'none' } }}
                required
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Type or pick a date (2020-2050)</Box>
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Label htmlFor="end_date">End Date *</Label>
              <Input
                id="end_date"
                type="date"
                value={formData.end_date}
                onChange={(e) =>
                  setFormData({ ...formData, end_date: e.target.value })
                }
                min={formData.start_date || "2020-01-01"}
                max="2050-12-31"
                sx={{ '&::-webkit-calendar-picker-indicator': { filter: (theme) => theme.palette.mode === 'dark' ? 'invert(1)' : 'none' } }}
                required
              />
              <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{formData.start_date ? "Must be after start date" : "Type or pick a date (2020-2050)"}</Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexDirection: 'row', gap: 1, pt: 1 }}>
              <Checkbox
                id="is_current"
                checked={formData.is_current}
                onCheckedChange={(checked) =>
                  setFormData({ ...formData, is_current: checked as boolean })
                }
              />
              <Label htmlFor="is_current" sx={{ cursor: 'pointer' }}>
                Mark as current term
              </Label>
            </Box>
          </Box>
          {/* Spacer to prevent footer from blocking checkbox */}
          <Box sx={{ height: 16 }}></Box>
          <DialogFooter sx={{ flexDirection: { sm: 'row' }, gap: 1 }}>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} sx={{ width: { sm: 'auto' } }}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending} sx={{ width: { sm: 'auto' } }}>
              {editingTerm ? "Update" : "Create"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
