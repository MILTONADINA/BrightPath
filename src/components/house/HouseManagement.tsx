/**
 * House System Management Components
 * 
 * UI for British curriculum house system management
 */

import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import StarIcon from "@mui/icons-material/Star";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useHouses, useCreateHouse, useAwardHousePoints, useHouseLeaderboard } from '@/hooks/queries/useAdvancedFeatures';
import { toast } from 'sonner';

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

    const { data: houses, isLoading } = useHouses();
    const { data: leaderboard } = useHouseLeaderboard();

    if (isLoading) {
        return <div>Loading houses...</div>;
    }

    return (
        <div className="space-y-6 p-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold">House System</h1>
                    <p className="text-muted-foreground">Manage houses and track points</p>
                </div>
                <div className="space-x-2">
                    <Button onClick={() => setAwardPointsDialogOpen(true)}>
                        <StarIcon className="mr-2 h-4 w-4" />
                        Award Points
                    </Button>
                    <Button onClick={() => setCreateDialogOpen(true)}>
                        <AddIcon className="mr-2 h-4 w-4" />
                        Create House
                    </Button>
                </div>
            </div>

            {/* Leaderboard */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <EmojiEventsIcon className="h-5 w-5 text-yellow-500" />
                        House Leaderboard
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="space-y-3">
                        {houses?.sort((a, b) => b.points_total - a.points_total).map((house, index) => (
                            <div
                                key={house.id}
                                className="flex items-center justify-between p-4 rounded-lg border"
                                style={{ borderLeftWidth: '4px', borderLeftColor: house.color }}
                            >
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center justify-center w-10 h-10 rounded-full bg-muted font-bold">
                                        #{index + 1}
                                    </div>
                                    <div>
                                        <h3 className="font-semibold text-lg">{house.name}</h3>
                                        {house.motto && (
                                            <p className="text-sm text-muted-foreground italic">{house.motto}</p>
                                        )}
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="text-2xl font-bold" style={{ color: house.color }}>
                                        {house.points_total}
                                    </div>
                                    <div className="text-sm text-muted-foreground">points</div>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            {/* House Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {houses?.map((house) => (
                    <Card key={house.id}>
                        <CardHeader style={{ backgroundColor: house.color, color: 'white' }}>
                            <CardTitle className="flex items-center justify-between">
                                {house.name}
                                <EmojiEventsIcon className="h-5 w-5" />
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="pt-4">
                            <div className="space-y-2">
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Total Points:</span>
                                    <span className="font-bold">{house.points_total}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-muted-foreground">Motto:</span>
                                    <span className="text-xs italic">{house.motto || 'N/A'}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <CreateHouseDialog open={createDialogOpen} onOpenChange={setCreateDialogOpen} />
            <AwardPointsDialog open={awardPointsDialogOpen} onOpenChange={setAwardPointsDialogOpen} houses={houses || []} />
        </div>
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
        await createMutation.mutateAsync({
            organization_id: 'current-org-id', // Should come from context
            ...formData,
        });
        toast.success('House created successfully!');
        onOpenChange(false);
        setFormData({ name: '', color: '#3B82F6', motto: '' });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Create New House</DialogTitle>
                    <DialogDescription>Add a new house to the school system</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label>House Name</Label>
                        <Input
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Gryffindor, Churchill, etc."
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>House Color</Label>
                        <Input
                            type="color"
                            value={formData.color}
                            onChange={(e) => setFormData({ ...formData, color: e.target.value })}
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>Motto (Optional)</Label>
                        <Input
                            value={formData.motto}
                            onChange={(e) => setFormData({ ...formData, motto: e.target.value })}
                            placeholder="e.g., Courage and Honor"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.name}>Create House</Button>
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
        await awardMutation.mutateAsync({
            ...formData,
            awarded_by: 'current-user-id', // Should come from auth context
        });
        toast.success(`${formData.points} points awarded successfully!`);
        onOpenChange(false);
        setFormData({ house_id: '', points: 10, reason: '', category: 'academic' });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Award House Points</DialogTitle>
                    <DialogDescription>Award or deduct points from a house</DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="space-y-2">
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
                    </div>
                    <div className="space-y-2">
                        <Label>Points (use negative for deduction)</Label>
                        <Input
                            type="number"
                            value={formData.points}
                            onChange={(e) => setFormData({ ...formData, points: parseInt(e.target.value) })}
                        />
                    </div>
                    <div className="space-y-2">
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
                    </div>
                    <div className="space-y-2">
                        <Label>Reason</Label>
                        <Textarea
                            value={formData.reason}
                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                            placeholder="Why are these points being awarded?"
                        />
                    </div>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button onClick={handleSubmit} disabled={!formData.house_id || !formData.reason}>
                        Award Points
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
