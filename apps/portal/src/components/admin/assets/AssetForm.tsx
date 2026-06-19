import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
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
import { useCreateAsset, useAssetCategories } from '@/hooks/useAssets';
import { TablesInsert } from '@/types/database.types';
import { Box } from "@mui/material";

const assetSchema = z.object({
    asset_name: z.string().min(1, 'Asset name is required'),
    asset_code: z.string().min(1, 'Asset code is required'),
    asset_category_id: z.string().min(1, 'Category is required'),
    description: z.string().optional(),
    serial_number: z.string().optional(),
    manufacturer: z.string().optional(),
    model: z.string().optional(),
    purchase_date: z.string().optional(),
    purchase_price: z.coerce.number().optional(),
    supplier: z.string().optional(),
    location: z.string().optional(),
    condition: z.enum(['new', 'good', 'fair', 'poor', 'damaged', 'disposed']),
    status: z.enum(['in_use', 'in_storage', 'under_repair', 'disposed', 'missing']),
});

type AssetFormData = z.infer<typeof assetSchema>;

export function AssetForm({ onSuccess }: { onSuccess: () => void }) {
    const { data: categories } = useAssetCategories();
    const createAsset = useCreateAsset();

    const form = useForm<AssetFormData>({
        resolver: zodResolver(assetSchema),
        defaultValues: {
            condition: 'good',
            status: 'in_storage',
        },
    });

    const onSubmit = (data: AssetFormData) => {
        createAsset.mutate(data as TablesInsert<'assets'>, {
            onSuccess: () => {
                form.reset();
                onSuccess();
            },
        });
    };

    return (
        <Form {...form}>
            <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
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
                    <Button type="submit" disabled={createAsset.isPending}>
                        {createAsset.isPending ? 'Creating...' : 'Create Asset'}
                    </Button>
                </Box>
            </Box>
        </Form>
    );
}
