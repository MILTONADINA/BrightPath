/**
 * Exam Seating Management Component
 * 
 * Automatic seating arrangement generation and management
 */

import { useState } from 'react';
import DownloadIcon from "@mui/icons-material/Download";
import GridViewIcon from "@mui/icons-material/GridView";
import ShuffleIcon from "@mui/icons-material/Shuffle";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useGenerateExamSeating, useExamSeating } from '@/hooks/queries/useAdvancedFeatures';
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
    const [rooms, setRooms] = useState<Room[]>([{ id: '1', name: 'Hall A', capacity: 100, rows: 10, columns: 10 }]);
    const [dialogOpen, setDialogOpen] = useState(false);

    const generateMutation = useGenerateExamSeating();
    const { data: seating } = useExamSeating(examTimetableEntryId);

    const handleGenerate = async () => {
        await generateMutation.mutateAsync({
            exam_timetable_entry_id: examTimetableEntryId,
            student_ids: studentIds,
            rooms,
        });
        toast.success('Seating arrangements generated!');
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
                            <Button size="sm" onClick={handleGenerate} disabled={remainingSeats < 0}>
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

                    {remainingSeats < 0 && (
                        <Box sx={{ bgcolor: 'error.light', border: 1, borderColor: 'error.light', borderRadius: 2, p: 2, mb: 2 }}>
                            <Box component="p" sx={{ color: 'error.main', fontWeight: 500 }}>⚠️ Insufficient capacity!</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                                You need {Math.abs(remainingSeats)} more seats. Please add more rooms or increase room capacity.
                            </Box>
                        </Box>
                    )}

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

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box component="h3" sx={{ fontWeight: 600 }}>Seating Map</Box>
                <Button size="sm" variant="outline">
                    <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                    Export PDF
                </Button>
            </Box>

            <Box sx={{ overflowX: 'auto' }}>
                <Box sx={{ display: 'grid', gap: 1 }} style={{ gridTemplateColumns: `repeat(${maxCol}, minmax(80px, 1fr))` }}>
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

function RoomConfigDialog({
    open,
    onOpenChange,
    rooms,
    setRooms
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    rooms: Room[];
    setRooms: (rooms: Room[]) => void;
}) {
    const [newRoom, setNewRoom] = useState<Room>({ id: '', name: '', capacity: 100, rows: 10, columns: 10 });

    const addRoom = () => {
        if (newRoom.name) {
            setRooms([...rooms, { ...newRoom, id: crypto.randomUUID() }]);
            setNewRoom({ id: '', name: '', capacity: 100, rows: 10, columns: 10 });
        }
    };

    const removeRoom = (index: number) => {
        setRooms(rooms.filter((_, i) => i !== index));
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent sx={{ maxWidth: '2xl' }}>
                <DialogHeader>
                    <DialogTitle>Configure Examination Rooms</DialogTitle>
                    <DialogDescription>Set up rooms and their seating capacity</DialogDescription>
                </DialogHeader>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box component="h4" sx={{ fontWeight: 500 }}>Current Rooms</Box>
                        {rooms.map((room, index) => (
                            <Box key={room.id || index} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, borderRadius: 1, border: 1, borderColor: 'divider' }}>
                                <div>
                                    <Box sx={{ fontWeight: 500 }}>{room.name}</Box>
                                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                        Capacity: {room.capacity} ({room.rows} rows × {room.columns} columns)
                                    </Box>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => removeRoom(index)}>Remove</Button>
                            </Box>
                        ))}
                    </Box>

                    <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
                        <Box component="h4" sx={{ fontWeight: 500, mb: 2 }}>Add New Room</Box>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label>Room Name</Label>
                                <Input
                                    value={newRoom.name}
                                    onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
                                    placeholder="e.g., Hall A"
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label>Capacity</Label>
                                <Input
                                    type="number"
                                    value={newRoom.capacity}
                                    onChange={(e) => setNewRoom({
                                        ...newRoom,
                                        capacity: parseInt(e.target.value),
                                        rows: Math.ceil(Math.sqrt(parseInt(e.target.value))),
                                        columns: Math.ceil(Math.sqrt(parseInt(e.target.value))),
                                    })}
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label>Rows</Label>
                                <Input
                                    type="number"
                                    value={newRoom.rows}
                                    onChange={(e) => setNewRoom({
                                        ...newRoom,
                                        rows: parseInt(e.target.value),
                                        capacity: parseInt(e.target.value) * newRoom.columns,
                                    })}
                                />
                            </Box>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Label>Columns</Label>
                                <Input
                                    type="number"
                                    value={newRoom.columns}
                                    onChange={(e) => setNewRoom({
                                        ...newRoom,
                                        columns: parseInt(e.target.value),
                                        capacity: newRoom.rows * parseInt(e.target.value),
                                    })}
                                />
                            </Box>
                        </Box>
                        <Button sx={{ mt: 2 }} onClick={addRoom} disabled={!newRoom.name}>
                            Add Room
                        </Button>
                    </Box>
                </Box>

                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)}>Done</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
