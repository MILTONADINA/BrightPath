import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAssets, useAssetCategories, useDeleteAsset } from '@/hooks/useAssets';
import { useTenantConfig } from '@/hooks/useTenantConfig';
import type { Tables } from '@/types/database.types';
import { AssetList } from '@/components/admin/assets/AssetList';
import { AssetForm } from '@/components/admin/assets/AssetForm';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import { formatStoredFeeMoney } from '@/lib/fee-currency';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import Box from "@mui/material/Box";
import Pagination from "@mui/material/Pagination";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type Asset = Tables<'assets'>;
const ASSETS_PER_PAGE = 20;

export default function AssetManagementPage() {
    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [categoryFilter, setCategoryFilter] = useState<string>('');
    const [page, setPage] = useState(1);
    const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
    const [viewingAsset, setViewingAsset] = useState<Asset | null>(null);
    const [deletingAsset, setDeletingAsset] = useState<Asset | null>(null);

    const deleteAsset = useDeleteAsset();
    // INV-MONEY-001/INV-VERIFY-013: assets store tenant-denominated Decimal
    // values without a currency column, so both routed renders must use the
    // tenant's stored unit instead of silently asserting Kenyan shillings.
    const { currency } = useTenantConfig();

    const { data: assetsResponse, isLoading, error: assetsError, refetch: refetchAssets } = useAssets({
        status: statusFilter || undefined,
        categoryId: categoryFilter || undefined,
        search: searchTerm.trim() || undefined,
        page,
        limit: ASSETS_PER_PAGE,
    });

    const { data: categories, error: categoriesError, refetch: refetchCategories } = useAssetCategories();

    // useAssets returns the paginated envelope ({ data, meta }); tolerate both
    // that shape and a bare array so the list never crashes on .filter.
    // Cast to DB Asset type — the child components (AssetList, AssetForm)
    // expect DB fields (asset_code, barcode, current_value, etc.) that the
    // API Asset type doesn't expose.  In practice the DB row IS the source
    // of truth; the API projection is a subset.
    const assets = (Array.isArray(assetsResponse)
        ? assetsResponse
        : (assetsResponse?.data ?? [])) as unknown as Asset[];

    const totalPages = Array.isArray(assetsResponse)
        ? 0
        : (assetsResponse?.meta.totalPages ?? 0);

    const readError = assetsError ?? categoriesError;
    // INV-TRUTH-001: asset/category read failures must not become an empty list or picker.
    if (readError) return <ErrorState error={readError} title="Asset data unavailable" retry={() => void Promise.all([refetchAssets(), refetchCategories()])} />;

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <PageHeader
                title="Asset Management"
                description="Manage school assets and inventory"
                action={
                    <Button onClick={() => setIsCreateDialogOpen(true)}>
                        <AddIcon sx={{ height: 16, width: 16, mr: 1 }} />
                        Add Asset
                    </Button>
                }
            />

            <Card sx={{ p: 3 }}>
                <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 2, mb: 3 }}>
                    <Box sx={{ flex: 1 }}>
                        <Box sx={{ position: 'relative' }}>
                            <SearchIcon sx={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', height: 16, width: 16, color: 'text.secondary' }} />
                            <Input
                                placeholder="Search by name, description, or serial number..."
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setPage(1);
                                }}
                                sx={{ pl: 5 }}
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Select
                            value={categoryFilter}
                            onValueChange={(value) => {
                                setCategoryFilter(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger sx={{ width: '180px' }}>
                                <FilterListIcon sx={{ height: 16, width: 16, mr: 1 }} />
                                <SelectValue placeholder="Category" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">All Categories</SelectItem>
                                {categories?.map((cat) => (
                                    <SelectItem key={cat.id} value={cat.id}>
                                        {cat.category_name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select
                            value={statusFilter}
                            onValueChange={(value) => {
                                setStatusFilter(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger sx={{ width: '180px' }}>
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="">All Status</SelectItem>
                                <SelectItem value="in_use">In Use</SelectItem>
                                <SelectItem value="in_storage">In Storage</SelectItem>
                                <SelectItem value="under_repair">Under Repair</SelectItem>
                                <SelectItem value="disposed">Disposed</SelectItem>
                                <SelectItem value="missing">Missing</SelectItem>
                            </SelectContent>
                        </Select>
                    </Box>
                </Box>

                <AssetList
                    assets={assets}
                    isLoading={isLoading}
                    currency={currency.code}
                    onView={(asset) => setViewingAsset(asset)}
                    onEdit={(asset) => setEditingAsset(asset)}
                    onDelete={(asset) => setDeletingAsset(asset)}
                />
                {!isLoading && totalPages > 1 && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                        <Pagination
                            count={totalPages}
                            page={page}
                            onChange={(_event, nextPage) => setPage(nextPage)}
                            color="primary"
                        />
                    </Box>
                )}
            </Card>

            <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
                    <DialogHeader>
                        <DialogTitle>Add New Asset</DialogTitle>
                        <DialogDescription>
                            Register a new asset in the system
                        </DialogDescription>
                    </DialogHeader>
                    <AssetForm onSuccess={() => setIsCreateDialogOpen(false)} />
                </DialogContent>
            </Dialog>

            <Dialog open={!!editingAsset} onOpenChange={(open) => !open && setEditingAsset(null)}>
                <DialogContent sx={{ maxWidth: '2xl', maxHeight: '90vh', overflowY: 'auto' }}>
                    <DialogHeader>
                        <DialogTitle>Edit Asset</DialogTitle>
                        <DialogDescription>
                            Update the details of this asset
                        </DialogDescription>
                    </DialogHeader>
                    {editingAsset && (
                        <AssetForm
                            asset={editingAsset}
                            onSuccess={() => setEditingAsset(null)}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={!!viewingAsset} onOpenChange={(open) => !open && setViewingAsset(null)}>
                <DialogContent sx={{ maxWidth: '2xl' }}>
                    <DialogHeader>
                        <DialogTitle>{viewingAsset?.asset_name}</DialogTitle>
                        <DialogDescription>{viewingAsset?.asset_code}</DialogDescription>
                    </DialogHeader>
                    {viewingAsset && (
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
                                gap: 2,
                            }}
                        >
                            {[
                                ['Status', viewingAsset.status?.replace('_', ' ') ?? '-'],
                                ['Condition', viewingAsset.condition ?? '-'],
                                ['Location', viewingAsset.location || '-'],
                                ['Serial Number', viewingAsset.serial_number || '-'],
                                ['Manufacturer', viewingAsset.manufacturer || '-'],
                                ['Model', viewingAsset.model || '-'],
                                ['Purchase Date', viewingAsset.purchase_date || '-'],
                                [
                                    'Current Value',
                                    viewingAsset.current_value
                                        ? formatStoredFeeMoney(viewingAsset.current_value, currency.code)
                                        : '-',
                                ],
                            ].map(([label, value]) => (
                                <Box key={label}>
                                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase' }}>
                                        {label}
                                    </Box>
                                    <Box sx={{ fontSize: '0.875rem' }}>{value}</Box>
                                </Box>
                            ))}
                            {viewingAsset.description && (
                                <Box sx={{ gridColumn: { sm: '1 / -1' } }}>
                                    <Box sx={{ fontSize: '0.75rem', color: 'text.secondary', textTransform: 'uppercase' }}>
                                        Description
                                    </Box>
                                    <Box sx={{ fontSize: '0.875rem' }}>{viewingAsset.description}</Box>
                                </Box>
                            )}
                        </Box>
                    )}
                </DialogContent>
            </Dialog>

            <ConfirmationDialog
                open={!!deletingAsset}
                onOpenChange={(open) => !open && setDeletingAsset(null)}
                title="Delete asset"
                description={
                    deletingAsset
                        ? `Are you sure you want to delete "${deletingAsset.asset_name}"? This action cannot be undone.`
                        : undefined
                }
                confirmText="Delete"
                variant="destructive"
                onConfirm={async () => {
                    if (deletingAsset) {
                        await deleteAsset.mutateAsync(deletingAsset.id);
                        setDeletingAsset(null);
                    }
                }}
            />
        </Box>
    );
}
