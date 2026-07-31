import CircularProgress from "@mui/material/CircularProgress";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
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
import type { SubjectWithUI, CreateSubjectUIInput } from "@/hooks/useSubjectCatalog";
import Box from "@mui/material/Box";

interface SubjectFormDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    editingSubject: SubjectWithUI | null;
    formData: CreateSubjectUIInput;
    onFormDataChange: (data: CreateSubjectUIInput) => void;
    onSubmit: (e: React.FormEvent) => void;
    isSubmitting: boolean;
}

export function SubjectFormDialog({
    open,
    onOpenChange,
    editingSubject,
    formData,
    onFormDataChange,
    onSubmit,
    isSubmitting,
}: SubjectFormDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: { sm: 'md' } }}>
                <DialogHeader>
                    <DialogTitle>{editingSubject ? 'Edit Subject' : 'Add Subject'}</DialogTitle>
                    <DialogDescription>
                        {editingSubject ? 'Update subject details' : 'Create a new subject for your institution'}
                    </DialogDescription>
                </DialogHeader>

                <Box component="form" onSubmit={onSubmit} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="subject_code">Subject Code *</Label>
                            <Input
                                id="subject_code"
                                placeholder="e.g., MATH101"
                                value={formData.subject_code}
                                onChange={(e) => onFormDataChange({ ...formData, subject_code: e.target.value })}
                                required
                            />
                        </Box>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="name">Subject Name *</Label>
                            <Input
                                id="name"
                                placeholder="e.g., Mathematics"
                                value={formData.name}
                                onChange={(e) => onFormDataChange({ ...formData, name: e.target.value })}
                                required
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                            <Label>Core Subject</Label>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                Core subjects are mandatory for all students
                            </Box>
                        </Box>
                        <Switch
                            checked={formData.category === 'core'}
                            onCheckedChange={(checked) => onFormDataChange({
                                ...formData,
                                category: checked ? 'core' : 'elective',
                            })}
                        />
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="description">Description</Label>
                        <Textarea
                            id="description"
                            placeholder="Brief description of the subject..."
                            rows={2}
                            value={formData.description}
                            onChange={(e) => onFormDataChange({ ...formData, description: e.target.value })}
                        />
                    </Box>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" disabled={isSubmitting}>
                            {isSubmitting && <CircularProgress size={16} sx={{ mr: 1 }} />}
                            {editingSubject ? 'Update' : 'Create'}
                        </Button>
                    </DialogFooter>
                </Box>
            </DialogContent>
        </Dialog>
    );
}

interface DeleteSubjectDialogProps {
    open: boolean;
    onOpenChange: () => void;
    onDelete: () => void;
    isPending: boolean;
}

export function DeleteSubjectDialog({ open, onOpenChange, onDelete, isPending }: DeleteSubjectDialogProps) {
    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete Subject</AlertDialogTitle>
                    <AlertDialogDescription>
                        Are you sure you want to delete this subject? This may affect courses and grades that reference it.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                        onClick={onDelete}
                        sx={{ bgcolor: 'error.main', color: 'error.contrastText', '&:hover': { bgcolor: 'error.dark' } }}
                    >
                        {isPending ? 'Deleting...' : 'Delete'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
