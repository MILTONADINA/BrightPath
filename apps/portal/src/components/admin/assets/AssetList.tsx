import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { Button } from '@/components/ui/button';
import { Tables } from '@/types/database.types';
import { Skeleton } from '@/components/ui/skeleton';
import { Box } from "@mui/material";

type Asset = Tables<'assets'>;

interface AssetListProps {
    assets?: Asset[];
    isLoading: boolean;
}

const statusColors: Record<string, string> = {
    in_use: '#22c55e',
    in_storage: '#3b82f6',
    under_repair: '#eab308',
    disposed: '#ef4444',
    missing: '#6b7280',
};

const conditionColors: Record<string, string> = {
    new: '#10b981',
    good: '#22c55e',
    fair: '#eab308',
    poor: '#f97316',
    damaged: '#ef4444',
    disposed: '#6b7280',
};

export function AssetList({ assets, isLoading }: AssetListProps) {
    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} sx={{ height: 64, width: '100%' }} />
                ))}
            </Box>
        );
    }

    if (!assets?.length) {
        return (
            <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
                No assets found. Add your first asset to get started.
            </Box>
        );
    }

    return (
        <Table>
            <TableHeader>
                <TableRow>
                    <TableHead>Asset Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Condition</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Value</TableHead>
                    <TableHead sx={{ textAlign: 'right' }}>Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {assets.map((asset) => (
                    <TableRow key={asset.id}>
                        <TableCell sx={{ fontWeight: 500 }}>{asset.asset_code}</TableCell>
                        <TableCell>{asset.asset_name}</TableCell>
                        <TableCell sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                            {/* Category will be loaded via relation */}
                            -
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.875rem' }}>{asset.location || '-'}</TableCell>
                        <TableCell>
                            <Badge style={{ backgroundColor: conditionColors[asset.condition] ?? '#6b7280', color: '#fff' }}> {/* radix primitive */}
                                {asset.condition}
                            </Badge>
                        </TableCell>
                        <TableCell>
                            <Badge style={{ backgroundColor: statusColors[asset.status] ?? '#6b7280', color: '#fff' }}> {/* radix primitive */}
                                {asset.status?.replace('_', ' ')}
                            </Badge>
                        </TableCell>
                        <TableCell>
                            {asset.current_value
                                ? new Intl.NumberFormat('en-US', {
                                    style: 'currency',
                                    currency: 'KES',
                                }).format(asset.current_value)
                                : '-'
                            }
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                <Button variant="ghost" size="icon">
                                    <VisibilityIcon sx={{ height: 16, width: 16 }} />
                                </Button>
                                <Button variant="ghost" size="icon">
                                    <EditIcon sx={{ height: 16, width: 16 }} />
                                </Button>
                                <Button variant="ghost" size="icon">
                                    <DeleteIcon sx={{ height: 16, width: 16, color: 'error.main' }} />
                                </Button>
                            </Box>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
