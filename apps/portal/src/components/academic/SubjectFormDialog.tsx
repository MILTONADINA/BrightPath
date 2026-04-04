import { Box } from "@mui/material";
import { Button } from "@/components/ui/button";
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export const SUBJECT_CATEGORIES = [
    { value: "core", label: "Core Subject" },
    { value: "elective", label: "Elective" },
    { value: "co-curricular", label: "Co-curricular" },
] as const;

export type SubjectCategory = 'core' | 'elective' | 'co-curricular';

export interface SubjectFormData {
    subject_code: string;
    name: string;
    description: string;
    category: SubjectCategory;
}

interface SubjectFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editing: boolean;
    formData: SubjectFormData;
    onFormDataChange: (data: SubjectFormData) => void;
    onSubmit: (e: React.FormEvent) => void;
    isPending: boolean;
}

export function SubjectFormDialog({
    open,
    onOpenChange,
    editing,
    formData,
    onFormDataChange,
    onSubmit,
    isPending,
}: SubjectFormDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>
                        {editing ? "Edit Subject" : "Add Subject"}
                    </DialogTitle>
                    <DialogDescription>
                        {editing
                            ? "Update the subject details"
                            : "Create a new subject for the curriculum"}
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={onSubmit}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="subject_code">Subject Code *</Label>
                            <Input
                                id="subject_code"
                                placeholder="e.g., MAT, ENG"
                                value={formData.subject_code}
                                onChange={(e) =>
                                    onFormDataChange({ ...formData, subject_code: e.target.value.toUpperCase() })
                                }
                                required
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="name">Subject Name *</Label>
                            <Input
                                id="name"
                                placeholder="e.g., Mathematics"
                                value={formData.name}
                                onChange={(e) =>
                                    onFormDataChange({ ...formData, name: e.target.value })
                                }
                                required
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="description">Description</Label>
                            <Input
                                id="description"
                                placeholder="Optional description"
                                value={formData.description}
                                onChange={(e) =>
                                    onFormDataChange({ ...formData, description: e.target.value })
                                }
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="category">Category *</Label>
                            <Select
                                value={formData.category}
                                onValueChange={(value: SubjectCategory) =>
                                    onFormDataChange({ ...formData, category: value })
                                }
                            >
                                <SelectTrigger id="category">
                                    <SelectValue placeholder="Select category" />
                                </SelectTrigger>
                                <SelectContent>
                                    {SUBJECT_CATEGORIES.map((cat) => (
                                        <SelectItem key={cat.value} value={cat.value}>
                                            {cat.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </Box>
                    </Box>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending}>
                            {editing ? "Update" : "Create"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
