/**
 * Grade Entry Student Row
 * Individual student grade input row for the grade entry detail page
 */

import { Input } from "@/components/ui/input";
import Box from "@mui/material/Box";
import {  } from "@mui/material";

interface GradeEntry {
    student_id: string;
    student_name: string;
    admission_number: string;
    marks_obtained: string;
    remarks: string;
    is_modified: boolean;
    existing_grade_id: string | null;
}

interface GradeEntryStudentRowProps {
    entry: GradeEntry;
    maxMarks: number;
    onScoreChange: (studentId: string, value: string) => void;
    onRemarksChange: (studentId: string, value: string) => void;
}

export function GradeEntryStudentRow({ entry, maxMarks, onScoreChange, onRemarksChange }: GradeEntryStudentRowProps) {
    return (
        <Box
            sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(1, minmax(0, 1fr))', md: 'repeat(12, 1fr)' }, gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: '8px', alignItems: 'center' }}>
            <Box sx={{ gridColumn: { md: 'span 4' } }}>
                <Box component="p" sx={{ fontWeight: 500 }}>{entry.student_name}</Box>
                <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>ADM: {entry.admission_number}</Box>
            </Box>

            <Box sx={{ gridColumn: { md: 'span 3' } }}>
                <Box component="label" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5, display: 'block' }}>
                    Marks (Max {maxMarks})
                </Box>
                <Input
                    type="number"
                    min="0"
                    max={maxMarks}
                    value={entry.marks_obtained}
                    onChange={(e) => onScoreChange(entry.student_id, e.target.value)}
                    className={
                        Number(entry.marks_obtained) > Number(maxMarks)
                            ? "border-red-500"
                            : ""
                    }
                />
                {Number(entry.marks_obtained) > Number(maxMarks) && (
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'error.main', mt: 0.5 }}>Exceeds max marks</Box>
                )}
            </Box>

            <Box sx={{ gridColumn: { md: 'span 5' } }}>
                <Box component="label" sx={{ fontSize: '0.75rem', color: 'text.secondary', mb: 0.5, display: 'block' }}>
                    Grade (e.g. A, B+) — optional
                </Box>
                {/* Maps to SaveGradesDto.grade -> grades.letter_grade, which is
                    @db.VarChar(5). The cap here (and the DTO's) was 8, so a
                    6-8 character grade was accepted by the form AND by
                    validation and then aborted the whole SERIALIZABLE upsert
                    transaction with a bare 400. All three numbers must agree. */}
                <Input
                    placeholder="A"
                    maxLength={5}
                    value={entry.remarks}
                    onChange={(e) => onRemarksChange(entry.student_id, e.target.value.slice(0, 5))}
                />
            </Box>
        </Box>
    );
}
