import { useForm } from 'react-hook-form';
import { zodFormResolver } from '@/lib/forms/zodFormResolver';
import { assetSchema, assetPriceText, type AssetFormData } from './assetSchema';
import { toAssetPayload } from './assetPayload';
import { Button } from '@/components/ui/button';
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useCreateAsset, useUpdateAsset, useAssetCategories } from '@/hooks/useAssets';
import type { Asset } from '@/hooks/useAssets';
import { Box } from "@mui/material";


export function AssetForm({ asset, onSuccess }: { asset?: Asset; onSuccess: () => void }) {
    const { data: categories } = useAssetCategories();
    const createAsset = useCreateAsset();
    const updateAsset = useUpdateAsset();
    const isEdit = !!asset;
    const isPending = createAsset.isPending || updateAsset.isPending;

    const form = useForm<AssetFormData>({
        resolver: zodFormResolver(assetSchema),
        defaultValues: asset
            ? {
                asset_name: asset.asset_name ?? '',
                asset_code: asset.asset_code ?? '',
                asset_category_id: asset.asset_category_id ?? '',
                description: asset.description ?? '',
                serial_number: asset.serial_number ?? '',
                manufacturer: asset.manufacturer ?? '',
                model: asset.model ?? '',
                purchase_date: asset.purchase_date ?? '',
                // @db.Decimal arrives as an exact string — seed the text input
                // with those digits verbatim, never through a float.
                purchase_price: assetPriceText(asset.purchase_price),
                supplier: asset.supplier ?? '',
                location: asset.location ?? '',
                condition: (asset.condition ?? 'good') as AssetFormData['condition'],
                status: (asset.status ?? 'in_storage') as AssetFormData['status'],
            }
            : {
                condition: 'good',
                status: 'in_storage',
            },
    });

    const onSubmit = (data: AssetFormData) => {
        // Field-by-field build (see assetPayload): the DTO whitelist and the
        // ''-vs-undefined rule are then checked by the compiler.
        const payload = toAssetPayload(data);
        if (isEdit && asset) {
            updateAsset.mutate(
                { id: asset.id, updates: payload },
                {
                    onSuccess: () => {
                        form.reset();
                        onSuccess();
                    },
                },
            );
            return;
        }
        createAsset.mutate(payload, {
            onSuccess: () => {
                form.reset();
                onSuccess();
            },
        });
    };

    return (
        <Form {...form}>
            <Box component="form" onSubmit={(e) => { void form.handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                    <FormField
                        control={form.control}
                        name="asset_name"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Asset Name *</FormLabel>
                                <FormControl>
                                    <Input {...field} placeholder="e.g., Dell Laptop" />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="asset_code"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Asset Code *</FormLabel>
                                <FormControl>
                                    <Input {...field} placeholder="e.g., LAP-001" />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </Box>

                <FormField
                    control={form.control}
                    name="asset_category_id"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Category *</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                    {categories?.map((cat) => (
                                        <SelectItem key={cat.id} value={cat.id}>
                                            {cat.category_name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Description</FormLabel>
                            <FormControl>
                                <Textarea {...field} rows={3} />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                    <FormField
                        control={form.control}
                        name="serial_number"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Serial Number</FormLabel>
                                <FormControl>
                                    <Input {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="manufacturer"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Manufacturer</FormLabel>
                                <FormControl>
                                    <Input {...field} placeholder="e.g., Dell" />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                    <FormField
                        control={form.control}
                        name="purchase_date"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Purchase Date</FormLabel>
                                <FormControl>
                                    <Input type="date" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="purchase_price"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Purchase Cost</FormLabel>
                                <FormControl>
                                    <Input type="number" step="0.01" {...field} />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </Box>

                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
                    <FormField
                        control={form.control}
                        name="condition"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Condition *</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="new">New</SelectItem>
                                        <SelectItem value="good">Good</SelectItem>
                                        <SelectItem value="fair">Fair</SelectItem>
                                        <SelectItem value="poor">Poor</SelectItem>
                                        <SelectItem value="damaged">Damaged</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />

                    <FormField
                        control={form.control}
                        name="status"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Status *</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        <SelectItem value="in_use">In Use</SelectItem>
                                        <SelectItem value="in_storage">In Storage</SelectItem>
                                        <SelectItem value="under_repair">Under Repair</SelectItem>
                                        <SelectItem value="disposed">Disposed</SelectItem>
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </Box>

                <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                        <FormItem>
                            <FormLabel>Location</FormLabel>
                            <FormControl>
                                <Input {...field} placeholder="e.g., IT Lab, Room 203" />
                            </FormControl>
                            <FormMessage />
                        </FormItem>
                    )}
                />

                <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                    <Button type="button" variant="outline" onClick={onSuccess}>
                        Cancel
                    </Button>
                    <Button type="submit" disabled={isPending}>
                        {isPending
                            ? (isEdit ? 'Saving...' : 'Creating...')
                            : (isEdit ? 'Save Changes' : 'Create Asset')}
                    </Button>
                </Box>
            </Box>
        </Form>
    );
}
