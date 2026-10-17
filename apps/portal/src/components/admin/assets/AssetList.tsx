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
import { formatStoredFeeMoney } from '@/lib/fee-currency';
import { Box, useTheme } from "@mui/material";
import type { Theme } from "@mui/material/styles";

type Asset = Tables<'assets'>;

interface AssetListProps {
    assets?: Asset[];
    isLoading: boolean;
    currency: string;
    onView?: (asset: Asset) => void;
    onEdit?: (asset: Asset) => void;
    onDelete?: (asset: Asset) => void;
}

// Map asset status/condition to theme palette tokens; resolved to hex at render
// time so they can be passed via the (forwarded) `style` prop on Badge.
const statusPalette: Record<string, (t: Theme) => string> = {
    in_use: (t) => t.palette.success.main,
    in_storage: (t) => t.palette.info.main,
    under_repair: (t) => t.palette.warning.main,
    disposed: (t) => t.palette.error.main,
    missing: (t) => t.palette.grey[500],
};

const conditionPalette: Record<string, (t: Theme) => string> = {
    new: (t) => t.palette.success.main,
    good: (t) => t.palette.success.main,
    fair: (t) => t.palette.warning.main,
    poor: (t) => t.palette.warning.main,
    damaged: (t) => t.palette.error.main,
    disposed: (t) => t.palette.grey[500],
};

// assets.condition / assets.status are nullable VarChar columns (schema.prisma),
// so a row can legitimately arrive with no value — resolve those (and any value
// the palette doesn't know) to the neutral token instead of indexing on null.
function paletteColor(
    palette: Record<string, (t: Theme) => string>,
    key: string | null,
    theme: Theme,
): string {
    const token = key === null ? undefined : palette[key];
    return (token ?? ((t: Theme) => t.palette.grey[500]))(theme);
}

export function AssetList({ assets, isLoading, currency, onView, onEdit, onDelete }: AssetListProps) {
    const theme = useTheme();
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
                            <Badge style={{ backgroundColor: paletteColor(conditionPalette, asset.condition, theme), color: theme.palette.common.white }}>
                                {asset.condition}
                            </Badge>
                        </TableCell>
                        <TableCell>
                            <Badge style={{ backgroundColor: paletteColor(statusPalette, asset.status, theme), color: theme.palette.common.white }}>
                                {asset.status?.replace('_', ' ')}
                            </Badge>
                        </TableCell>
                        <TableCell>
                            {/* INV-MONEY-001/INV-VERIFY-013: assets have no
                                per-row unit; their values use the tenant's
                                stored currency, never a hardcoded KES label. */}
                            {asset.current_value
                                ? formatStoredFeeMoney(asset.current_value, currency)
                                : '-'
                            }
                        </TableCell>
                        <TableCell sx={{ textAlign: 'right' }}>
                            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                                <Button variant="ghost" size="icon" aria-label={`View ${asset.asset_name}`} onClick={() => onView?.(asset)}>
                                    <VisibilityIcon sx={{ height: 16, width: 16 }} />
                                </Button>
                                <Button variant="ghost" size="icon" aria-label={`Edit ${asset.asset_name}`} onClick={() => onEdit?.(asset)}>
                                    <EditIcon sx={{ height: 16, width: 16 }} />
                                </Button>
                                <Button variant="ghost" size="icon" aria-label={`Delete ${asset.asset_name}`} onClick={() => onDelete?.(asset)}>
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
