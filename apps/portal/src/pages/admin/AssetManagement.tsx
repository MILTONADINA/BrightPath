import { useState } from 'react';
import AddIcon from "@mui/icons-material/Add";
import FilterListIcon from "@mui/icons-material/FilterList";
import SearchIcon from "@mui/icons-material/Search";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAssets, useAssetCategories } from '@/hooks/useAssets';
import { AssetList } from '@/components/admin/assets/AssetList';
import { AssetForm } from '@/components/admin/assets/AssetForm';
import { PageHeader } from '@/components/shared/PageHeader';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import Box from "@mui/material/Box";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export default function AssetManagementPage() {
    const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [categoryFilter, setCategoryFilter] = useState<string>('');

    const { data: assetsResponse, isLoading } = useAssets({
        status: statusFilter || undefined,
        categoryId: categoryFilter || undefined,
    });

    const { data: categories } = useAssetCategories();

    // useAssets returns the paginated envelope ({ data, meta }); tolerate both
    // that shape and a bare array so the list never crashes on .filter.
    const assets = Array.isArray(assetsResponse)
        ? assetsResponse
        : (assetsResponse?.data ?? []);

    const filteredAssets = assets.filter((asset) =>
        asset.asset_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        asset.asset_code?.toLowerCase().includes(searchTerm.toLowerCase())
    );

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
                                placeholder="Search assets by name or code..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                sx={{ pl: 5 }}
                            />
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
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

                        <Select value={statusFilter} onValueChange={setStatusFilter}>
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

                <AssetList assets={filteredAssets} isLoading={isLoading} />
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
        </Box>
    );
}
