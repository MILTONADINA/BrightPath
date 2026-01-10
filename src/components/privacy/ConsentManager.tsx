/**
 * Consent Management Component
 * 
 * GDPR/African Data Protection compliance
 */

import { useState, useEffect, useCallback } from 'react';
import DeleteIcon from "@mui/icons-material/Delete";
import DownloadIcon from "@mui/icons-material/Download";
import ErrorIcon from "@mui/icons-material/Error";
import InfoIcon from "@mui/icons-material/Info";
import SecurityIcon from "@mui/icons-material/Security";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/useToast';
import {
    getCurrentUserForConsent,
    loadUserConsents,
    updateExistingConsent,
    createConsent,
    requestDataExport as apiRequestDataExport,
    requestDataErasure as apiRequestDataErasure,
    type Consent,
} from '@/lib/api/consent';
import { format } from 'date-fns';

export function ConsentManager() {
    const [consents, setConsents] = useState<Consent[]>([]);
    const [loading, setLoading] = useState(true);
    const [dataExportRequested, setDataExportRequested] = useState(false);
    const [erasureDialogOpen, setErasureDialogOpen] = useState(false);
    const [erasureReason, setErasureReason] = useState('');
    const [erasureProcessing, setErasureProcessing] = useState(false);
    const { toast } = useToast();

    useEffect(() => {
        loadConsents();
    }, [loadConsents]);

    const loadConsents = useCallback(async () => {
        const user = await getCurrentUserForConsent();
        if (!user) return;

        try {
            const data = await loadUserConsents(user.id);
            setConsents(data);
        } catch (error) {
            console.error('Failed to load consents:', error);
        }
        setLoading(false);
    }, []);

    const updateConsent = useCallback(async (consentType: string, granted: boolean) => {
        const user = await getCurrentUserForConsent();
        if (!user) return;

        const consent = consents.find(c => c.consent_type === consentType);

        try {
            if (consent) {
                await updateExistingConsent(consent.id, granted);
            } else {
                await createConsent(user.id, consentType, granted);
            }
            await loadConsents();
            toast({
                title: granted ? 'Consent Granted' : 'Consent Withdrawn',
                description: `Your ${consentType.replace('_', ' ')} preference has been updated.`,
            });
        } catch (error) {
            console.error('Failed to update consent:', error);
            toast({
                title: 'Update Failed',
                description: 'Failed to update consent preference. Please try again.',
                variant: 'destructive',
            });
        }
    }, [consents, loadConsents, toast]);

    const requestDataExport = useCallback(async () => {
        const user = await getCurrentUserForConsent();
        if (!user) return;

        setDataExportRequested(true);

        try {
            await apiRequestDataExport(user.id);
            toast({
                title: 'Data Export Requested',
                description: 'You will receive an email when your data is ready to download (usually within 24 hours).',
            });
        } catch (error) {
            console.error('Failed to request data export:', error);
            setDataExportRequested(false);
            toast({
                title: 'Request Failed',
                description: 'Unable to request data export. Please try again.',
                variant: 'destructive',
            });
        }
    }, [toast]);

    const handleErasureClick = useCallback(() => {
        setErasureReason('');
        setErasureDialogOpen(true);
    }, []);

    const confirmDataErasure = useCallback(async () => {
        const user = await getCurrentUserForConsent();
        if (!user) return;

        setErasureProcessing(true);

        try {
            await apiRequestDataErasure(user.id, erasureReason || undefined);
            toast({
                title: 'Deletion Requested',
                description: 'You will receive a confirmation email. Your data will be deleted after 30 days unless you cancel the request.',
            });
            setErasureDialogOpen(false);
            setErasureReason('');
        } catch (error) {
            console.error('Failed to request data erasure:', error);
            toast({
                title: 'Request Failed',
                description: 'Unable to request data deletion. Please contact support.',
                variant: 'destructive',
            });
        } finally {
            setErasureProcessing(false);
        }
    }, [erasureReason, toast]);

    const cancelErasure = useCallback(() => {
        setErasureDialogOpen(false);
        setErasureReason('');
    }, []);

    const getConsentValue = useCallback((type: string): boolean => {
        const consent = consents.find(c => c.consent_type === type);
        return consent?.granted || false;
    }, [consents]);

    if (loading) {
        return <div className="text-center py-8 text-muted-foreground">Loading consents...</div>;
    }

    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <SecurityIcon className="h-5 w-5" />
                        <CardTitle>Data Processing Consent</CardTitle>
                    </div>
                    <CardDescription>
                        Manage how your personal data is processed and stored
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    <Alert>
                        <InfoIcon className="h-4 w-4" />
                        <AlertDescription>
                            Some consents are required for the service to function. Optional consents can be withdrawn at any time.
                        </AlertDescription>
                    </Alert>

                    {/* Required Consents */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold">Required Consents</h3>

                        <div className="flex items-center justify-between space-x-2">
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="data_processing">Data Processing</Label>
                                <p className="text-sm text-muted-foreground">
                                    Process your personal data for educational services
                                </p>
                                {getConsentValue('data_processing') && (
                                    <p className="text-xs text-muted-foreground">
                                        Granted: {format(new Date(consents.find(c => c.consent_type === 'data_processing')?.granted_at || ''), 'PPP')}
                                    </p>
                                )}
                            </div>
                            <Switch
                                id="data_processing"
                                checked={true}
                                disabled
                                aria-describedby="data_processing_desc"
                            />
                        </div>

                        <div className="flex items-center justify-between space-x-2">
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="data_storage">Data Storage</Label>
                                <p className="text-sm text-muted-foreground">
                                    Store your data securely in our systems
                                </p>
                            </div>
                            <Switch
                                id="data_storage"
                                checked={true}
                                disabled
                            />
                        </div>
                    </div>

                    <Separator />

                    {/* Optional Consents */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold">Optional Consents</h3>

                        <div className="flex items-center justify-between space-x-2">
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="marketing">Marketing Communications</Label>
                                <p className="text-sm text-muted-foreground">
                                    Receive updates about new features and services
                                </p>
                            </div>
                            <Switch
                                id="marketing"
                                checked={getConsentValue('marketing')}
                                onCheckedChange={(checked) => updateConsent('marketing', checked)}
                            />
                        </div>

                        <div className="flex items-center justify-between space-x-2">
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="analytics">Analytics & Performance</Label>
                                <p className="text-sm text-muted-foreground">
                                    Help us improve by sharing anonymous usage data
                                </p>
                            </div>
                            <Switch
                                id="analytics"
                                checked={getConsentValue('analytics')}
                                onCheckedChange={(checked) => updateConsent('analytics', checked)}
                            />
                        </div>

                        <div className="flex items-center justify-between space-x-2">
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="third_party_sharing">Third-Party Sharing</Label>
                                <p className="text-sm text-muted-foreground">
                                    Share data with educational partners (e.g., exam boards)
                                </p>
                            </div>
                            <Switch
                                id="third_party_sharing"
                                checked={getConsentValue('third_party_sharing')}
                                onCheckedChange={(checked) => updateConsent('third_party_sharing', checked)}
                            />
                        </div>
                    </div>

                    <Separator />

                    {/* Data Rights */}
                    <div className="space-y-4">
                        <h3 className="text-sm font-semibold">Your Data Rights</h3>

                        <div className="grid gap-3">
                            <Button
                                variant="outline"
                                className="justify-start"
                                onClick={requestDataExport}
                                disabled={dataExportRequested}
                            >
                                <DownloadIcon className="mr-2 h-4 w-4" />
                                {dataExportRequested ? 'Export Requested' : 'Download My Data'}
                            </Button>

                            <Button
                                variant="destructive"
                                className="justify-start"
                                onClick={handleErasureClick}
                            >
                                <DeleteIcon className="mr-2 h-4 w-4" />
                                Request Data Deletion
                            </Button>
                        </div>

                        <Alert>
                            <ErrorIcon className="h-4 w-4" />
                            <AlertDescription>
                                Data deletion requests have a 30-day grace period. You can cancel the request during this time.
                            </AlertDescription>
                        </Alert>
                    </div>
                </CardContent>
            </Card>

            {/* Legal Information */}
            <Card>
                <CardHeader>
                    <CardTitle>Legal Basis</CardTitle>
                    <CardDescription>
                        How we process your data according to data protection laws
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                    <p>
                        <strong>Contract:</strong> We process data necessary for providing educational services.
                    </p>
                    <p>
                        <strong>Consent:</strong> We process additional data (marketing, analytics) only with your explicit consent.
                    </p>
                    <p>
                        <strong>Legal Obligation:</strong> We retain certain data to comply with educational regulations.
                    </p>
                    <p className="text-xs text-muted-foreground mt-4">
                        For more information, see our <a href="/legal/privacy-policy" className="underline">Privacy Policy</a>
                    </p>
                </CardContent>
            </Card>

            {/* Data Erasure Confirmation Dialog */}
            <Dialog open={erasureDialogOpen} onOpenChange={setErasureDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Request Data Deletion</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to request deletion of your data? 
                            This action cannot be undone after the 30-day grace period.
                        </DialogDescription>
                    </DialogHeader>
                    
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="erasure-reason">Reason for deletion (optional)</Label>
                            <Textarea
                                id="erasure-reason"
                                placeholder="Please provide a reason for your request..."
                                value={erasureReason}
                                onChange={(e) => setErasureReason(e.target.value)}
                                rows={3}
                            />
                        </div>
                        
                        <Alert variant="destructive">
                            <ErrorIcon className="h-4 w-4" />
                            <AlertDescription>
                                You will lose access to all your data including academic records, 
                                certificates, and account history after the 30-day grace period.
                            </AlertDescription>
                        </Alert>
                    </div>

                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={cancelErasure}
                            disabled={erasureProcessing}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={confirmDataErasure}
                            disabled={erasureProcessing}
                        >
                            {erasureProcessing ? 'Processing...' : 'Confirm Deletion Request'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
