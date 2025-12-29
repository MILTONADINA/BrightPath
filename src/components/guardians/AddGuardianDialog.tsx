import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useCreateGuardian, useUpdateGuardian, type Guardian } from '@/hooks/use-guardians';

const guardianSchema = z.object({
    title: z.enum(['Mr', 'Mrs', 'Ms', 'Dr', 'Prof', 'Rev']).optional(),
    first_name: z.string().min(1, 'First name is required'),
    last_name: z.string().min(1, 'Last name is required'),
    phone_primary: z.string().min(10, 'Valid phone number required'),
    phone_secondary: z.string().optional(),
    email: z.string().email().optional().or(z.literal('')),
    address: z.string().optional(),
    city: z.string().optional(),
    postal_code: z.string().optional(),
    occupation: z.string().optional(),
    employer: z.string().optional(),
    work_phone: z.string().optional(),
    national_id: z.string().optional(),
    preferred_language: z.string().default('en'),
    preferred_contact_method: z.enum(['sms', 'email', 'phone_call', 'whatsapp', 'in_app']).default('sms'),
    sms_opt_in: z.boolean().default(true),
    email_opt_in: z.boolean().default(true),
});

type GuardianFormData = z.infer<typeof guardianSchema>;

interface AddGuardianDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    guardian?: Guardian;
}

export function AddGuardianDialog({ open, onOpenChange, guardian }: AddGuardianDialogProps) {
    const createGuardian = useCreateGuardian();
    const updateGuardian = useUpdateGuardian();

    const form = useForm<GuardianFormData>({
        resolver: zodResolver(guardianSchema),
        defaultValues: guardian || {
            preferred_language: 'en',
            preferred_contact_method: 'sms',
            sms_opt_in: true,
            email_opt_in: true,
        },
    });

    const onSubmit = async (data: GuardianFormData) => {
        try {
            if (guardian) {
                await updateGuardian.mutateAsync({ id: guardian.id, data });
            } else {
                await createGuardian.mutateAsync(data);
            }
            onOpenChange(false);
            form.reset();
        } catch (error) {
            // Error handling is done in the hook
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{guardian ? 'Edit Guardian' : 'Add New Guardian'}</DialogTitle>
                </DialogHeader>

                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="title">Title</Label>
                            <Select
                                value={form.watch('title')}
                                onValueChange={(value) => form.setValue('title', value as 'Mr' | 'Mrs' | 'Ms' | 'Dr' | 'Prof' | 'Rev')}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Select title" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Mr">Mr</SelectItem>
                                    <SelectItem value="Mrs">Mrs</SelectItem>
                                    <SelectItem value="Ms">Ms</SelectItem>
                                    <SelectItem value="Dr">Dr</SelectItem>
                                    <SelectItem value="Prof">Prof</SelectItem>
                                    <SelectItem value="Rev">Rev</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="first_name">First Name *</Label>
                            <Input
                                id="first_name"
                                {...form.register('first_name')}
                                placeholder="Enter first name"
                            />
                            {form.formState.errors.first_name && (
                                <p className="text-sm text-red-600">{form.formState.errors.first_name.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="last_name">Last Name *</Label>
                            <Input
                                id="last_name"
                                {...form.register('last_name')}
                                placeholder="Enter last name"
                            />
                            {form.formState.errors.last_name && (
                                <p className="text-sm text-red-600">{form.formState.errors.last_name.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="phone_primary">Primary Phone *</Label>
                            <Input
                                id="phone_primary"
                                {...form.register('phone_primary')}
                                placeholder="+254712345678"
                            />
                            {form.formState.errors.phone_primary && (
                                <p className="text-sm text-red-600">{form.formState.errors.phone_primary.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="phone_secondary">Secondary Phone</Label>
                            <Input
                                id="phone_secondary"
                                {...form.register('phone_secondary')}
                                placeholder="+254712345678"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                {...form.register('email')}
                                placeholder="guardian@example.com"
                            />
                            {form.formState.errors.email && (
                                <p className="text-sm text-red-600">{form.formState.errors.email.message}</p>
                            )}
                        </div>

                        <div className="space-y-2 col-span-2">
                            <Label htmlFor="address">Address</Label>
                            <Input
                                id="address"
                                {...form.register('address')}
                                placeholder="Street address"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="city">City</Label>
                            <Input id="city" {...form.register('city')} placeholder="City" />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="postal_code">Postal Code</Label>
                            <Input id="postal_code" {...form.register('postal_code')} placeholder="00100" />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="occupation">Occupation</Label>
                            <Input id="occupation" {...form.register('occupation')} placeholder="Occupation" />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="employer">Employer</Label>
                            <Input id="employer" {...form.register('employer')} placeholder="Employer name" />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="work_phone">Work Phone</Label>
                            <Input id="work_phone" {...form.register('work_phone')} placeholder="+254..." />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="national_id">National ID</Label>
                            <Input id="national_id" {...form.register('national_id')} placeholder="ID number" />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="preferred_contact_method">Preferred Contact Method</Label>
                            <Select
                                value={form.watch('preferred_contact_method')}
                                onValueChange={(value) => form.setValue('preferred_contact_method', value as 'sms' | 'email' | 'phone_call' | 'whatsapp' | 'in_app')}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="sms">SMS</SelectItem>
                                    <SelectItem value="email">Email</SelectItem>
                                    <SelectItem value="phone_call">Phone Call</SelectItem>
                                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                                    <SelectItem value="in_app">In-App</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={createGuardian.isPending || updateGuardian.isPending}>
                            {createGuardian.isPending || updateGuardian.isPending
                                ? 'Saving...'
                                : guardian
                                    ? 'Update Guardian'
                                    : 'Create Guardian'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
