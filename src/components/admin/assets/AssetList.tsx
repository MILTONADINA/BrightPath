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

type Asset = Tables<'assets'>;

interface AssetListProps {
    assets?: Asset[];
    isLoading: boolean;
}

const statusColors = {
    in_use: 'bg-green-500',
    in_storage: 'bg-blue-500',
    under_repair: 'bg-yellow-500',
    disposed: 'bg-red-500',
    missing: 'bg-gray-500',
};

const conditionColors = {
    new: 'bg-emerald-500',
    good: 'bg-green-500',
    fair: 'bg-yellow-500',
    poor: 'bg-orange-500',
    damaged: 'bg-red-500',
    disposed: 'bg-gray-500',
};

export function AssetList({ assets, isLoading }: AssetListProps) {
    if (isLoading) {
        return (
            <div className="space-y-3">
                {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                ))}
            </div>
        );
    }

    if (!assets?.length) {
        return (
            <div className="text-center py-12 text-muted-foreground">
                No assets found. Add your first asset to get started.
            </div>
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
                    <TableHead className="text-right">Actions</TableHead>
                </TableRow>
            </TableHeader>
            <TableBody>
                {assets.map((asset) => (
                    <TableRow key={asset.id}>
                        <TableCell className="font-medium">{asset.asset_code}</TableCell>
                        <TableCell>{asset.asset_name}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                            {/* Category will be loaded via relation */}
                            -
                        </TableCell>
                        <TableCell className="text-sm">{asset.location || '-'}</TableCell>
                        <TableCell>
                            <Badge className={conditionColors[asset.condition as keyof typeof conditionColors]}>
                                {asset.condition}
                            </Badge>
                        </TableCell>
                        <TableCell>
                            <Badge className={statusColors[asset.status as keyof typeof statusColors]}>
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
                        <TableCell className="text-right">
                            <div className="flex justify-end gap-2">
                                <Button variant="ghost" size="icon">
                                    <VisibilityIcon className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon">
                                    <EditIcon className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon">
                                    <DeleteIcon className="h-4 w-4 text-destructive" />
                                </Button>
                            </div>
                        </TableCell>
                    </TableRow>
                ))}
            </TableBody>
        </Table>
    );
}
