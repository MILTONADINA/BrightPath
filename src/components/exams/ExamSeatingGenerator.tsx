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
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                        <span className="flex items-center gap-2">
                            <GridViewIcon className="h-5 w-5" />
                            Exam Seating Arrangement
                        </span>
                        <div className="flex gap-2">
                            <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                                <ShuffleIcon className="mr-2 h-4 w-4" />
                                Configure Rooms
                            </Button>
                            <Button size="sm" onClick={handleGenerate} disabled={remainingSeats < 0}>
                                Generate Seating
                            </Button>
                        </div>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="grid grid-cols-3 gap-4 mb-6">
                        <div className="text-center p-4 rounded-lg bg-blue-50">
                            <div className="text-2xl font-bold text-blue-600">{studentIds.length}</div>
                            <div className="text-sm text-muted-foreground">Total Candidates</div>
                        </div>
                        <div className="text-center p-4 rounded-lg bg-green-50">
                            <div className="text-2xl font-bold text-green-600">{totalCapacity}</div>
                            <div className="text-sm text-muted-foreground">Total Capacity</div>
                        </div>
                        <div className={`text-center p-4 rounded-lg ${remainingSeats < 0 ? 'bg-red-50' : 'bg-gray-50'}`}>
                            <div className={`text-2xl font-bold ${remainingSeats < 0 ? 'text-red-600' : 'text-gray-600'}`}>
                                {remainingSeats}
                            </div>
                            <div className="text-sm text-muted-foreground">Remaining Seats</div>
                        </div>
                    </div>

                    {remainingSeats < 0 && (
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                            <p className="text-red-800 font-medium">⚠️ Insufficient capacity!</p>
                            <p className="text-sm text-red-600">
                                You need {Math.abs(remainingSeats)} more seats. Please add more rooms or increase room capacity.
                            </p>
                        </div>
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
                        <div className="text-center py-12 text-muted-foreground">
                            <GridViewIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                            <p>No seating arrangement generated yet</p>
                            <p className="text-sm">Click "Generate Seating" to create arrangements</p>
                        </div>
                    )}
                </CardContent>
            </Card>

            <RoomConfigDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                rooms={rooms}
                setRooms={setRooms}
            />
        </div>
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
        <div className="space-y-4">
            <div className="flex justify-between items-center">
                <h3 className="font-semibold">Seating Map</h3>
                <Button size="sm" variant="outline">
                    <DownloadIcon className="mr-2 h-4 w-4" />
                    Export PDF
                </Button>
            </div>

            <div className="overflow-x-auto">
                <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${maxCol}, minmax(80px, 1fr))` }}>
                    {Array.from({ length: maxRow * maxCol }, (_, i) => {
                        const row = Math.floor(i / maxCol) + 1;
                        const col = (i % maxCol) + 1;
                        const seat = seating.find(s => s.row_number === row && s.column_number === col);

                        return (
                            <div
                                key={`${row}-${col}`}
                                className={`p-2 rounded border text-center text-xs ${seat ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-200'
                                    }`}
                            >
                                {seat ? (
                                    <>
                                        <div className="font-mono font-bold">{seat.seat_number}</div>
                                        <div className="truncate" title={seat.students?.first_name + ' ' + seat.students?.last_name}>
                                            {seat.students?.admission_number}
                                        </div>
                                    </>
                                ) : (
                                    <div className="text-gray-400">Empty</div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 mt-6">
                {seating.map((seat) => (
                    <div key={seat.id} className="p-2 rounded border text-sm">
                        <div className="font-bold">{seat.seat_number}</div>
                        <div>{seat.students?.first_name} {seat.students?.last_name}</div>
                        <div className="text-xs text-muted-foreground">{seat.students?.admission_number}</div>
                    </div>
                ))}
            </div>
        </div>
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
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Configure Examination Rooms</DialogTitle>
                    <DialogDescription>Set up rooms and their seating capacity</DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <h4 className="font-medium">Current Rooms</h4>
                        {rooms.map((room, index) => (
                            <div key={room.id || index} className="flex items-center justify-between p-3 rounded border">
                                <div>
                                    <div className="font-medium">{room.name}</div>
                                    <div className="text-sm text-muted-foreground">
                                        Capacity: {room.capacity} ({room.rows} rows × {room.columns} columns)
                                    </div>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => removeRoom(index)}>Remove</Button>
                            </div>
                        ))}
                    </div>

                    <div className="border-t pt-4">
                        <h4 className="font-medium mb-4">Add New Room</h4>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Room Name</Label>
                                <Input
                                    value={newRoom.name}
                                    onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
                                    placeholder="e.g., Hall A"
                                />
                            </div>
                            <div className="space-y-2">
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
                            </div>
                            <div className="space-y-2">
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
                            </div>
                            <div className="space-y-2">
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
                            </div>
                        </div>
                        <Button className="mt-4" onClick={addRoom} disabled={!newRoom.name}>
                            Add Room
                        </Button>
                    </div>
                </div>

                <DialogFooter>
                    <Button onClick={() => onOpenChange(false)}>Done</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
