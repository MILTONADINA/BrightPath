/**
 * Consent Management Component
 *
 * GDPR/African Data Protection compliance
 */

import { useState, useEffect, useCallback } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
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
import { Box } from "@mui/material";
import { prodConsole } from "@/lib/production-logger";
import { ConsentToggles } from './ConsentToggles';
import { ErasureDialog } from './ErasureDialog';
import { ErrorState } from '@/components/shared/ErrorState';

export function ConsentManager() {
    const [consents, setConsents] = useState<Consent[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadState, setLoadState] = useState<'ok' | 'no-user' | 'error'>('ok');
    const [dataExportRequested, setDataExportRequested] = useState(false);
    const [erasureDialogOpen, setErasureDialogOpen] = useState(false);
    const [erasureReason, setErasureReason] = useState('');
    const [erasureProcessing, setErasureProcessing] = useState(false);
    const { toast } = useToast();

    const loadConsents = useCallback(async () => {
        setLoading(true);
        try {
            const user = await getCurrentUserForConsent();
            if (!user) {
                setLoadState('no-user');
                return;
            }

            const data = await loadUserConsents(user.id);
            setConsents(data);
            setLoadState('ok');
        } catch (error) {
            prodConsole.error('Failed to load consents:', error);
            setLoadState('error');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadConsents(); // loadConsents catches its own errors
    }, [loadConsents]);

    const updateConsent = useCallback(async (consentType: string, granted: boolean) => {
        try {
            const user = await getCurrentUserForConsent();
            if (!user) return;

            const consent = consents.find(c => c.consent_type === consentType);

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
        let requested = false;
        try {
            const user = await getCurrentUserForConsent();
            if (!user) return;

            setDataExportRequested(true);
            requested = true;
            await apiRequestDataExport(user.id);
            toast({
                title: 'Data Export Requested',
                description: 'You will receive an email when your data is ready to download (usually within 24 hours).',
            });
        } catch (error) {
            prodConsole.error('Failed to request data export:', error);
            if (requested) setDataExportRequested(false);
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
        let processing = false;
        try {
            const user = await getCurrentUserForConsent();
            if (!user) return;

            setErasureProcessing(true);
            processing = true;
            await apiRequestDataErasure(erasureReason || null);
            toast({
                title: 'Request sent',
                description: 'Your school will review your request. Nothing is deleted until they approve it. Attendance, grades and payment records are kept.',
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
            if (processing) setErasureProcessing(false);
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

    if (loadState === 'no-user') {
        return <Box sx={{ textAlign: 'center', py: 4, color: 'text.secondary' }}>Sign in to manage your consent preferences.</Box>;
    }

    if (loadState === 'error') {
        return <ErrorState title="Consent preferences unavailable" retry={() => { void loadConsents(); }} />;
    }

    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
            <ConsentToggles
                consents={consents}
                getConsentValue={getConsentValue}
                updateConsent={(a0, a1) => { void updateConsent(a0, a1); /* updateConsent catches its own errors */ }}
                requestDataExport={() => { void requestDataExport(); /* requestDataExport catches its own errors */ }}
                dataExportRequested={dataExportRequested}
                onErasureClick={handleErasureClick}
            />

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
                        For more information, see our <Box component="a" href="/privacy" sx={{ textDecoration: 'underline' }}>Privacy Policy</Box>
                    </Box>
                </CardContent>
            </Card>

            <ErasureDialog
                open={erasureDialogOpen}
                onOpenChange={setErasureDialogOpen}
                erasureReason={erasureReason}
                onReasonChange={setErasureReason}
                onConfirm={() => { void confirmDataErasure(); /* confirmDataErasure catches its own errors */ }}
                onCancel={cancelErasure}
                isProcessing={erasureProcessing}
            />
        </Box>
    );
}
