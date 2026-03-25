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
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";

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
            prodConsole.error('Failed to load consents:', error);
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
            prodConsole.error('Failed to update consent:', error);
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
            prodConsole.error('Failed to request data export:', error);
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
            prodConsole.error('Failed to request data erasure:', error);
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
        return <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Loading consents...</Box>;
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <Card>
                <CardHeader>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <SecurityIcon sx={{ height: 20, width: 20 }} />
                        <CardTitle>Data Processing Consent</CardTitle>
                    </Box>
                    <CardDescription>
                        Manage how your personal data is processed and stored
                    </CardDescription>
                </CardHeader>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Alert>
                        <InfoIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>
                            Some consents are required for the service to function. Optional consents can be withdrawn at any time.
                        </AlertDescription>
                    </Alert>

                    {/* Required Consents */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>Required Consents</Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
                            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Label htmlFor="data_processing">Data Processing</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Process your personal data for educational services
                                </Box>
                                {getConsentValue('data_processing') && (
                                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                        Granted: {format(new Date(consents.find(c => c.consent_type === 'data_processing')?.granted_at || ''), 'PPP')}
                                    </Box>
                                )}
                            </Box>
                            <Switch
                                id="data_processing"
                                checked={true}
                                disabled
                                aria-describedby="data_processing_desc"
                            />
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
                            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Label htmlFor="data_storage">Data Storage</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Store your data securely in our systems
                                </Box>
                            </Box>
                            <Switch
                                id="data_storage"
                                checked={true}
                                disabled
                            />
                        </Box>
                    </Box>

                    <Separator />

                    {/* Optional Consents */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>Optional Consents</Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
                            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Label htmlFor="marketing">Marketing Communications</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Receive updates about new features and services
                                </Box>
                            </Box>
                            <Switch
                                id="marketing"
                                checked={getConsentValue('marketing')}
                                onCheckedChange={(checked) => updateConsent('marketing', checked)}
                            />
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
                            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Label htmlFor="analytics">Analytics & Performance</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Help us improve by sharing anonymous usage data
                                </Box>
                            </Box>
                            <Switch
                                id="analytics"
                                checked={getConsentValue('analytics')}
                                onCheckedChange={(checked) => updateConsent('analytics', checked)}
                            />
                        </Box>

                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', gap: 1 }}>
                            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                                <Label htmlFor="third_party_sharing">Third-Party Sharing</Label>
                                <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                                    Share data with educational partners (e.g., exam boards)
                                </Box>
                            </Box>
                            <Switch
                                id="third_party_sharing"
                                checked={getConsentValue('third_party_sharing')}
                                onCheckedChange={(checked) => updateConsent('third_party_sharing', checked)}
                            />
                        </Box>
                    </Box>

                    <Separator />

                    {/* Data Rights */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box component="h3" sx={{ fontSize: '0.875rem', fontWeight: 600 }}>Your Data Rights</Box>

                        <Box sx={{ display: 'grid', gap: 1.5 }}>
                            <Button
                                variant="outline"
                                sx={{ justifyContent: 'flex-start' }}
                                onClick={requestDataExport}
                                disabled={dataExportRequested}
                            >
                                <DownloadIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                {dataExportRequested ? 'Export Requested' : 'Download My Data'}
                            </Button>

                            <Button
                                variant="destructive"
                                sx={{ justifyContent: 'flex-start' }}
                                onClick={handleErasureClick}
                            >
                                <DeleteIcon sx={{ mr: 1, height: 16, width: 16 }} />
                                Request Data Deletion
                            </Button>
                        </Box>

                        <Alert>
                            <ErrorIcon sx={{ height: 16, width: 16 }} />
                            <AlertDescription>
                                Data deletion requests have a 30-day grace period. You can cancel the request during this time.
                            </AlertDescription>
                        </Alert>
                    </Box>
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
                <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 1, fontSize: '0.875rem' }}>
                    <p>
                        <strong>Contract:</strong> We process data necessary for providing educational services.
                    </p>
                    <p>
                        <strong>Consent:</strong> We process additional data (marketing, analytics) only with your explicit consent.
                    </p>
                    <p>
                        <strong>Legal Obligation:</strong> We retain certain data to comply with educational regulations.
                    </p>
                    <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 2 }}>
                        For more information, see our <a href="/legal/privacy-policy" sx={{ textDecoration: 'underline' }}>Privacy Policy</a>
                    </Box>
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
                    
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, py: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="erasure-reason">Reason for deletion (optional)</Label>
                            <Textarea
                                id="erasure-reason"
                                placeholder="Please provide a reason for your request..."
                                value={erasureReason}
                                onChange={(e) => setErasureReason(e.target.value)}
                                rows={3}
                            />
                        </Box>
                        
                        <Alert variant="destructive">
                            <ErrorIcon sx={{ height: 16, width: 16 }} />
                            <AlertDescription>
                                You will lose access to all your data including academic records, 
                                certificates, and account history after the 30-day grace period.
                            </AlertDescription>
                        </Alert>
                    </Box>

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
        </Box>
    );
}
