import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import MenuBookIcon from "@mui/icons-material/MenuBook";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import type { SubjectWithUI } from "@/hooks/useSubjectCatalog";
import Box from "@mui/material/Box";

interface SubjectsTableProps {
    subjects: SubjectWithUI[];
    onEdit: (subject: SubjectWithUI) => void;
    onDelete: (id: string) => void;
}

export function SubjectsTable({ subjects, onEdit, onDelete }: SubjectsTableProps) {
    if (subjects.length === 0) {
        return (
            <Card>
                <CardContent sx={{ py: 6, textAlign: 'center' }}>
                    <MenuBookIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, color: 'text.secondary' }} />
                    <Box component="h3" sx={{ fontSize: '1.125rem', fontWeight: 600, mb: 1 }}>No subjects found</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>
                        Create subjects to define your institution's curriculum
                    </Box>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card>
            <CardContent sx={{ pt: 3 }}>
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Code</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Description</TableHead>
                            <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {subjects.map((subject) => (
                            <TableRow key={subject.id}>
                                <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{subject.code}</TableCell>
                                <TableCell sx={{ fontWeight: 500 }}>{subject.name}</TableCell>
                                <TableCell>
                                    <Badge variant={subject.is_core ? 'default' : 'secondary'}>
                                        {subject.category}
                                    </Badge>
                                </TableCell>
                                <TableCell sx={{ color: 'text.secondary', maxWidth: 'xs', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                    {subject.description || '-'}
                                </TableCell>
                                <TableCell sx={{ textAlign: 'right' }}>
                                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                        <Button variant="ghost" size="icon" aria-label={`Edit ${subject.name}`} onClick={() => onEdit(subject)}>
                                            <EditIcon sx={{ height: 16, width: 16 }} />
                                        </Button>
                                        <Button variant="ghost" size="icon" aria-label={`Delete ${subject.name}`} onClick={() => onDelete(subject.id)}>
                                            <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                        </Button>
                                    </Box>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>
    );
}
