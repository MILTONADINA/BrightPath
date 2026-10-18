import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import StarIcon from "@mui/icons-material/Star";
import CircularProgress from '@mui/material/CircularProgress';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/shared/ErrorState';
import { useCreateHouse, useAwardHousePoints, useHouseLeaderboard } from '@/hooks/queries/useAdvancedFeatures';
import { toast } from 'sonner';
import { Box } from "@mui/material";
interface House {
  id: string;
  name: string;
  color: string;
  motto?: string;
  points_total: number;
}
type PointsCategory = 'academic' | 'sports' | 'conduct' | 'service' | 'arts' | 'other';
export function HouseManagementPage() {
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [awardPointsDialogOpen, setAwardPointsDialogOpen] = useState(false);
    const { data: leaderboard, isLoading, error, refetch } = useHouseLeaderboard();
    if (isLoading) {
        return <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}><CircularProgress aria-label="Loading houses" /></Box>;
    }
    if (error) {
        return <ErrorState error={error} title="House data unavailable" message="The complete house standings could not be loaded." retry={() => void refetch()} />;
    }
    // The exhaustive leaderboard is both the complete house inventory and the
    // authoritative points ledger. Keep its server-defined ordering intact.
    const houses: House[] = (leaderboard ?? []).map(({ house, totalPoints }) => ({
        id: house.id,
        name: house.name,
        color: house.color || '#3B82F6',
        motto: house.motto,
        points_total: totalPoints,
    }));
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box>
                    <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>House System</Box>
                    <Box component="p" sx={{ color: 'text.secondary' }}>Manage houses and track points</Box>
                </Box>
                <Box sx={{ display: 'flex', flexDirection: 'row', gap: 1 }}>
                    <Button onClick={() => setAwardPointsDialogOpen(true)}>
                        <StarIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Award Points
                    </Button>
                    <Button onClick={() => setCreateDialogOpen(true)}>
                        <AddIcon sx={{ mr: 1, height: 16, width: 16 }} />
                        Create House
                    </Button>
                </Box>
            </Box>
            {/* Leaderboard */}
            <Card>
                <CardHeader>
                    <CardTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <EmojiEventsIcon sx={{ height: 20, width: 20, color: 'warning.main' }} />
                        House Leaderboard
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                        {houses.map((house, index) => (
                            <Box
                                key={house.id}
                                sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 2, borderRadius: 2, border: 1, borderColor: 'divider', borderLeftWidth: '4px', borderLeftColor: house.color }}
                            >
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: '50%', bgcolor: 'grey.100', fontWeight: 700 }}>
                                        #{index + 1}
                                    </Box>
                                    <Box>
                                        <Box component="h3" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>{house.name}</Box>
                                        {house.motto && (
                                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', fontStyle: 'italic' }}>{house.motto}</Box>
                                        )}
                                    </Box>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                    <Box sx={{ fontSize: '1.5rem', fontWeight: 700, color: house.color }}>
                                        {house.points_total}
                                    </Box>
                                    <Box sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>points</Box>
                                </Box>
                            </Box>
                        ))}
                    </Box>
                </CardContent>
            </Card>
            {/* House Grid */}
            <Box sx={{ display: 'grid', gridTemplateColumns: { lg: 'repeat(4, 1fr)' }, gap: 2 }}>
                {houses.map((house) => (
                    <Card key={house.id}>
                        <CardHeader sx={{ bgcolor: house.color, color: 'common.white' }}>
                            <CardTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                                {house.name}
                                <EmojiEventsIcon sx={{ height: 20, width: 20 }} />
                            </CardTitle>
                        </CardHeader>
                        <CardContent sx={{ pt: 2 }}>
                            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                    <Box component="span" sx={{ color: 'text.secondary' }}>Total Points:</Box>
                                    <Box component="span" sx={{ fontWeight: 700 }}>{house.points_total}</Box>
                                </Box>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.875rem' }}>
                                    <Box component="span" sx={{ color: 'text.secondary' }}>Motto:</Box>
                                    <Box component="span" sx={{ fontSize: '0.75rem', fontStyle: 'italic' }}>{house.motto || 'N/A'}</Box>
                                </Box>
                            </Box>
                        </CardContent>
                    </Card>
                ))}
            </Box>
            <CreateHouseDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
            <AwardPointsDialog open={awardPointsDialogOpen} onOpenChange={setAwardPointsDialogOpen} houses={houses} />
        </Box>
    );
}

function CreateHouseDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
    const [formData, setFormData] = useState({
        name: '',
        color: '#3B82F6',
        motto: '',
    });
    const createMutation = useCreateHouse();
    const handleSubmit = async () => {
        try {
            // organization_id is derived server-side from the JWT tenant.
            await createMutation.mutateAsync({ ...formData });
            toast.success('House created successfully!');
            onOpenChange(false);
            setFormData({ name: '', color: '#3B82F6', motto: '' });
        } catch {
            // The shared hook reports the write failure; keep the dialog open instead of claiming success.
        }
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Create New House</DialogTitle>
                    <DialogDescription>Add a new house to the school system</DialogDescription>
                </DialogHeader>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>House Name</Label>
                        <Input
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Gryffindor, Churchill, etc."
                        />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>House Color</Label>
                        <Input
                            type="color"
                            value={formData.color}
                            onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                        />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Motto (Optional)</Label>
                        <Input
                            value={formData.motto}
                            onChange={(e) => setFormData({ ...formData, motto: e.target.value })}
                            placeholder="e.g., Courage and Honor"
                        />
                    </Box>
                </Box>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={() => { void handleSubmit(); }} disabled={!formData.name}>Create House</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

function AwardPointsDialog({
    open,
    onOpenChange,
    houses
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    houses: House[];
}) {
    const [formData, setFormData] = useState({
        house_id: '',
        points: 10,
        reason: '',
        category: 'academic' as PointsCategory,
    });
    const awardMutation = useAwardHousePoints();

    const handleSubmit = async () => {
        try {
            await awardMutation.mutateAsync({
                ...formData,
                awarded_by: 'current-user-id', // Should come from auth context
            });
            const magnitude = Math.abs(formData.points);
            toast.success(
                formData.points < 0
                    ? `${magnitude} points deducted successfully!`
                    : `${magnitude} points awarded successfully!`
            );
            onOpenChange(false);
            setFormData({ house_id: '', points: 10, reason: '', category: 'academic' });
        } catch {
            // The shared hook reports the write failure; keep the dialog open instead of claiming success.
        }
    };
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Award House Points</DialogTitle>
                    <DialogDescription>Award or deduct points from a house</DialogDescription>
                </DialogHeader>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>House</Label>
                        <Select value={formData.house_id} onValueChange={(v) => setFormData({ ...formData, house_id: v })}>
                            <SelectTrigger>
                                <SelectValue placeholder="Select house" />
                            </SelectTrigger>
                            <SelectContent>
                                {houses.map((house) => (
                                    <SelectItem key={house.id} value={house.id}>{house.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Points (use negative for deduction)</Label>
                        <Input
                            type="number"
                            value={formData.points}
                            onChange={(e) => {
                                const parsed = parseInt(e.target.value, 10);
                                setFormData({ ...formData, points: Number.isNaN(parsed) ? 0 : parsed });
                            }}
                        />
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Category</Label>
                        <Select value={formData.category} onValueChange={(v) => setFormData({ ...formData, category: v as PointsCategory })}>
                            <SelectTrigger>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="academic">Academic</SelectItem>
                                <SelectItem value="sports">Sports</SelectItem>
                                <SelectItem value="conduct">Conduct</SelectItem>
                                <SelectItem value="service">Service</SelectItem>
                                <SelectItem value="arts">Arts</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label>Reason</Label>
                        <Textarea
                            value={formData.reason}
                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                            placeholder="Why are these points being awarded?"
                        />
                    </Box>
                </Box>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={() => { void handleSubmit(); }} disabled={!formData.house_id || !formData.reason || formData.points === 0}>
                        {formData.points < 0 ? 'Deduct Points' : 'Award Points'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
