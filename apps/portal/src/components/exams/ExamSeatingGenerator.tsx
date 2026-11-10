/**
 * Exam Seating Management Component
 *
 * Automatic seating arrangement generation and management
 */

import { CLIENT_ROW_EXPORT_ADMITTED } from '@/lib/release/clientRowExport';
import { useState } from 'react';
import DownloadIcon from "@mui/icons-material/Download";
import GridViewIcon from "@mui/icons-material/GridView";
import ShuffleIcon from "@mui/icons-material/Shuffle";
import { RoomConfigDialog } from "./RoomConfigDialog";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGenerateExamSeating, useExamSeating } from '@/hooks/queries/useAdvancedFeatures';
import { generateSeatingPdf } from '@/lib/pdf/pdf-generator';
import { toast } from 'sonner';
import { Box } from "@mui/material";

interface Room {
    id: string;
    name: string;
    capacity: number;
    rows: number;
    columns: number;
}

export function ExamSeatingGenerator({ examTimetableEntryId, studentIds }: { examTimetableEntryId: string; studentIds: string[] }) {
    // INV-TRUTH-005 — a plausible seeded hall reaches mutateAsync and becomes
    // persisted seating even though the exam officer never configured a room.
    const [rooms, setRooms] = useState<Room[]>([]);
    const [dialogOpen, setDialogOpen] = useState(false);

    const generateMutation = useGenerateExamSeating();
    const { data: seating } = useExamSeating(examTimetableEntryId);

    const handleGenerate = async () => {
        try {
            await generateMutation.mutateAsync({
                exam_timetable_entry_id: examTimetableEntryId,
                student_ids: studentIds,
                rooms,
            });
            toast.success('Seating arrangements generated!');
        } catch {
            // A rejected generation previously became an unhandled promise and
            // left exam staff with no indication that no seating was created.
            toast.error('Failed to generate seating arrangements');
        }
    };

    const totalCapacity = rooms.reduce((sum, room) => sum + room.capacity, 0);
    const remainingSeats = totalCapacity - studentIds.length;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Card>
                <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <GridViewIcon sx={{ height: 20, width: 20 }} />
                            Exam Seating Arrangement
                        </Box>
                        <Box sx={{ display: 'flex', gap: 1 }}>
                            <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                                <ShuffleIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Configure Rooms
                            </Button>
                            <Button size="sm" onClick={() => { void handleGenerate(); }} disabled={rooms.length === 0 || remainingSeats < 0}>
                                Generate Seating
                            </Button>
                        </Box>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2, mb: 3 }}>
                        <Box sx={{ textAlign: 'center', p: 2, borderRadius: 2, bgcolor: 'primary.light' }}>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'primary.main' }}>{studentIds.length}</Box>
                            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Candidates</Box>
                        </Box>
                        <Box sx={{ textAlign: 'center', p: 2, borderRadius: 2, bgcolor: 'success.light' }}>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'success.main' }}>{totalCapacity}</Box>
                            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Capacity</Box>
                        </Box>
                        <Box sx={{ textAlign: 'center', p: 2, borderRadius: 2, bgcolor: remainingSeats < 0 ? 'error.light' : 'grey.100' }}>
                            <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: remainingSeats < 0 ? 'error.dark' : 'text.secondary' }}>
                                {remainingSeats}
                            </Box>
                            <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Remaining Seats</Box>
                        </Box>
                    </Box>

                    {rooms.length === 0 ? (
                        <Box sx={{ bgcolor: 'action.hover', border: 1, borderColor: 'divider', borderRadius: 2, p: 2, mb: 2 }}>
                            <Box component="p" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                                No examination rooms configured. Configure at least one room before generating seating.
                            </Box>
                        </Box>
                    ) : remainingSeats < 0 ? (
                        <Box sx={{ bgcolor: 'error.light', border: 1, borderColor: 'error.light', borderRadius: 2, p: 2, mb: 2 }}>
                            <Box component="p" sx={{ color: 'error.main', fontWeight: 500 }}>⚠️ Insufficient capacity!</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                                You need {Math.abs(remainingSeats)} more seats. Please add more rooms or increase room capacity.
                            </Box>
                        </Box>
                    ) : null}

                    {seating && seating.length > 0 ? (
                        <Tabs defaultValue={seating[0]?.room || 'preview'}>
                            <TabsList>
                                {Array.from(new Set(seating.map(s => s.room))).map(room => (
                                    <TabsTrigger key={room} value={room}>{room}</TabsTrigger>
                                ))}
                            </TabsList>

                            {Array.from(new Set(seating.map(s => s.room))).map(room => (
                                <TabsContent key={room} value={room}>
                                    <SeatingGrid seating={seating.filter(s => s.room === room)} />
                                </TabsContent>
                            ))}
                        </Tabs>
                    ) : (
                        <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                            <GridViewIcon sx={{ height: 48, width: 48, mx: 'auto', mb: 2, opacity: 0.2 }} />
                            <p>No seating arrangement generated yet</p>
                            <Box component="p" sx={{ fontSize: '0.875rem' }}>Click "Generate Seating" to create arrangements</Box>
                        </Box>
                    )}
                </CardContent>
            </Card>

            <RoomConfigDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                rooms={rooms}
                setRooms={setRooms}
            />
        </Box>
    );
}

interface SeatingEntry {
  id: string;
  seat_number: string;
  room: string;
  row_number?: number | null;
  column_number?: number | null;
  students?: {
    first_name?: string;
    last_name?: string;
    admission_number?: string;
  };
}

function SeatingGrid({ seating }: { seating: SeatingEntry[] }) {
    const maxRow = Math.max(...seating.map(s => s.row_number || 0));
    const maxCol = Math.max(...seating.map(s => s.column_number || 0));

    const handleExportPdf = () => {
        if (seating.length === 0) {
            toast.error('No seating to export');
            return;
        }
        const room = seating[0]?.room || 'Room';
        try {
            const blob = generateSeatingPdf(room, seating);
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `seating-map-${room.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.pdf`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch {
            toast.error('Failed to export seating PDF');
        }
    };

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="h3" sx={{ fontWeight: 600 }}>Seating Map</Box>
                {CLIENT_ROW_EXPORT_ADMITTED && (
                  <Button size="sm" variant="outline" onClick={handleExportPdf}>
                      <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                      Export PDF
                  </Button>
                )}
            </Box>

            <Box sx={{ overflowX: 'auto' }}>
                <Box sx={{ display: 'grid', gap: 1, gridTemplateColumns: `repeat(${maxCol}, minmax(80px, 1fr))` }}>
                    {Array.from({ length: maxRow * maxCol }, (_, i) => {
                        const row = Math.floor(i / maxCol) + 1;
                        const col = (i % maxCol) + 1;
                        const seat = seating.find(s => s.row_number === row && s.column_number === col);

                        return (
                            <Box
                                key={`${row}-${col}`}
                                sx={{ p: 1, borderRadius: 1, border: 1, textAlign: 'center', fontSize: '0.75rem', bgcolor: seat ? 'primary.light' : 'grey.100', borderColor: seat ? 'primary.light' : 'grey.300' }}
                            >
                                {seat ? (
                                    <>
                                        <Box sx={{ fontFamily: 'monospace', fontWeight: 700 }}>{seat.seat_number}</Box>
                                        <Box sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={seat.students?.first_name + ' ' + seat.students?.last_name}>
                                            {seat.students?.admission_number}
                                        </Box>
                                    </>
                                ) : (
                                    <Box sx={{ color: 'text.disabled' }}>Empty</Box>
                                )}
                            </Box>
                        );
                    })}
                </Box>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, gap: 1, mt: 3 }}>
                {seating.map((seat) => (
                    <Box key={seat.id} sx={{ p: 1, borderRadius: 1, border: 1, borderColor: 'divider', fontSize: '0.875rem' }}>
                        <Box sx={{ fontWeight: 700 }}>{seat.seat_number}</Box>
                        <div>{seat.students?.first_name} {seat.students?.last_name}</div>
                        <Box sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{seat.students?.admission_number}</Box>
                    </Box>
                ))}
            </Box>
        </Box>
    );
}

export { RoomConfigDialog } from "./RoomConfigDialog";
