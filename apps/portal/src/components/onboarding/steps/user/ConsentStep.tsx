import { useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SecurityIcon from "@mui/icons-material/Security";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { getUser, updateUser } from "@/lib/auth/authService";
import { updateMyConsents } from "@/lib/api/profile";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { OnboardingStepProps } from "@/types/onboarding";
import { Alert, AlertDescription } from "@/components/ui/alert";

const consentSchema = z.object({
    termsAccepted: z.boolean().refine((val) => val === true, {
        message: "You must accept the terms and conditions",
    }),
    privacyAccepted: z.boolean().refine((val) => val === true, {
        message: "You must accept the privacy policy",
    }),
    dataProcessingAccepted: z.boolean().refine((val) => val === true, {
        message: "You must consent to data processing",
    }),
    communicationsOptIn: z.boolean().optional(),
});

type ConsentForm = z.infer<typeof consentSchema>;

export function ConsentStep({ onNext, correlationId }: OnboardingStepProps) {
    const [isSaving, setIsSaving] = useState(false);
    const { toast } = useToast();

    const {
        _register,
        handleSubmit,
        watch,
        setValue,
        formState: { errors },
    } = useForm<ConsentForm>({
        resolver: zodResolver(consentSchema),
        defaultValues: {
            termsAccepted: false,
            privacyAccepted: false,
            dataProcessingAccepted: false,
            communicationsOptIn: true,
        },
    });

    const termsAccepted = watch("termsAccepted");
    const privacyAccepted = watch("privacyAccepted");
    const dataProcessingAccepted = watch("dataProcessingAccepted");
    const communicationsOptIn = watch("communicationsOptIn");

    const onSubmit = async (data: ConsentForm) => {
        setIsSaving(true);
        try {
            const user = await getUser();
            if (!user) throw new Error("No user found");

            const consentsData = {
                terms_accepted_at: new Date().toISOString(),
                privacy_accepted_at: new Date().toISOString(),
                data_processing_accepted_at: new Date().toISOString(),
                communications_opt_in: data.communicationsOptIn ?? true,
            };

            // Save consent preferences to user metadata
            await updateUser({ data: { consents: consentsData } });

            // Save to profiles table via backend API
            await updateMyConsents(consentsData);

            await Analytics.trackOnboardingStepCompleted(
                "consent",
                Date.now(),
                0,
                correlationId
            );

            toast({
                title: "Consent Recorded",
                description: "Your preferences have been saved successfully",
            });

            onNext();
        } catch (error: unknown) {
            toast({
                title: "Error",
                description:
                    (error instanceof Error ? error.message : String(error)) ||
                    "Failed to save consent preferences",
                variant: "destructive",
            });
        } finally {
            setIsSaving(false);
        }
    };


    return (
        <Card sx={{ maxWidth: '2xl', mx: 'auto' }}>
            <CardHeader>
                <CardTitle>Terms &amp; Consent</CardTitle>
                <CardDescription>
                    Please review and accept our policies to continue
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {/* Terms and Conditions */}
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                            <Checkbox
                                id="termsAccepted"
                                checked={termsAccepted}
                                onCheckedChange={(checked) =>
                                    setValue("termsAccepted", checked === true)
                                }
                                aria-invalid={!!errors.termsAccepted}
                            />
                            <Box sx={{ lineHeight: 1 }}>
                                <Label
                                    htmlFor="termsAccepted"
                                    sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}
                                >
                                    <DescriptionIcon sx={{ height: 16, width: 16 }} />
                                    <span>
                                        I accept the{" "}
                                        <Box
                                            component="a"
                                            href="/terms"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            sx={{ color: 'primary.main', '&:hover': { textDecoration: 'underline' } }}
                                        >
                                            Terms and Conditions
                                        </Box>{" "}
                                        *
                                    </span>
                                </Label>
                                {errors.termsAccepted && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                                        {errors.termsAccepted.message}
                                    </Box>
                                )}
                            </Box>
                        </Box>

                        {/* Privacy Policy */}
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                            <Checkbox
                                id="privacyAccepted"
                                checked={privacyAccepted}
                                onCheckedChange={(checked) =>
                                    setValue("privacyAccepted", checked === true)
                                }
                                aria-invalid={!!errors.privacyAccepted}
                            />
                            <Box sx={{ lineHeight: 1 }}>
                                <Label
                                    htmlFor="privacyAccepted"
                                    sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}
                                >
                                    <SecurityIcon sx={{ height: 16, width: 16 }} />
                                    <span>
                                        I accept the{" "}
                                        <Box
                                            component="a"
                                            href="/privacy"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            sx={{ color: 'primary.main', '&:hover': { textDecoration: 'underline' } }}
                                        >
                                            Privacy Policy
                                        </Box>{" "}
                                        *
                                    </span>
                                </Label>
                                {errors.privacyAccepted && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                                        {errors.privacyAccepted.message}
                                    </Box>
                                )}
                            </Box>
                        </Box>

                        {/* Data Processing Consent */}
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                            <Checkbox
                                id="dataProcessingAccepted"
                                checked={dataProcessingAccepted}
                                onCheckedChange={(checked) =>
                                    setValue("dataProcessingAccepted", checked === true)
                                }
                                aria-invalid={!!errors.dataProcessingAccepted}
                            />
                            <Box sx={{ lineHeight: 1 }}>
                                <Label
                                    htmlFor="dataProcessingAccepted"
                                    sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}
                                >
                                    <DescriptionIcon sx={{ height: 16, width: 16 }} />
                                    <span>
                                        I consent to the processing of my personal data as described
                                        in the Privacy Policy *
                                    </span>
                                </Label>
                                {errors.dataProcessingAccepted && (
                                    <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                                        {errors.dataProcessingAccepted.message}
                                    </Box>
                                )}
                            </Box>
                        </Box>

                        {/* Optional: Communications Opt-in */}
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                            <Checkbox
                                id="communicationsOptIn"
                                checked={communicationsOptIn}
                                onCheckedChange={(checked) =>
                                    setValue("communicationsOptIn", checked === true)
                                }
                            />
                            <Box sx={{ lineHeight: 1 }}>
                                <Label
                                    htmlFor="communicationsOptIn"
                                    sx={{ display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer' }}
                                >
                                    <NotificationsIcon sx={{ height: 16, width: 16 }} />
                                    <span>
                                        I would like to receive product updates, newsletters, and
                                        important announcements (optional)
                                    </span>
                                </Label>
                            </Box>
                        </Box>
                    </Box>

                    {/* Info Alert */}
                    <Alert>
                        <SecurityIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>
                            <strong>Your Privacy Matters</strong>
                            <br />
                            We are committed to protecting your personal information. You can
                            withdraw consent or update your preferences anytime in your account
                            settings.
                        </AlertDescription>
                    </Alert>

                    {/* Submit Button */}
                    <Box sx={{ display: 'flex', justifyContent: 'flex-end', pt: 2 }}>
                        <Button
                            type="submit"
                            disabled={
                                isSaving ||
                                !termsAccepted ||
                                !privacyAccepted ||
                                !dataProcessingAccepted
                            }
                        >
                            {isSaving && <CircularProgress size={16} sx={{ mr: 1 }} />}
                            Accept &amp; Continue
                        </Button>
                    </Box>

                    <Box component="p" sx={{ fontSize: '0.75rem', textAlign: 'center', color: 'text.secondary' }}>
                        * Required fields must be accepted to continue
                    </Box>
                </Box>
            </CardContent>
        </Card>
    );
}
