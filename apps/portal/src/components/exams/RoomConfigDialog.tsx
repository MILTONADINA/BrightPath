import { useState } from 'react';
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
import { Box } from "@mui/material";

interface Room {
    id: string;
    name: string;
    capacity: number;
    rows: number;
    columns: number;
}

export function RoomConfigDialog({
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
                                        Capacity: {room.capacity} ({room.rows} rows x {room.columns} columns)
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
