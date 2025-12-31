import { useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import DescriptionIcon from "@mui/icons-material/Description";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SecurityIcon from "@mui/icons-material/Security";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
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
import { ScrollArea } from "@/components/ui/scroll-area";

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
        register,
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
            const {
                data: { user },
            } = await supabase.auth.getUser();
            if (!user) throw new Error("No user found");

            // Save consent preferences to user metadata
            const { error: updateError } = await supabase.auth.updateUser({
                data: {
                    consents: {
                        terms_accepted_at: new Date().toISOString(),
                        privacy_accepted_at: new Date().toISOString(),
                        data_processing_accepted_at: new Date().toISOString(),
                        communications_opt_in: data.communicationsOptIn ?? true,
                    },
                },
            });

            if (updateError) throw updateError;

            // Also save to profiles table for easier querying
            const { error: profileError } = await supabase
                .from("profiles")
                .update({
                    consents: {
                        terms_accepted_at: new Date().toISOString(),
                        privacy_accepted_at: new Date().toISOString(),
                        data_processing_accepted_at: new Date().toISOString(),
                        communications_opt_in: data.communicationsOptIn ?? true,
                    },
                })
                .eq("id", user.id);

            if (profileError) {
                console.error("Failed to update profile consents:", profileError);
                // Don't throw - prefer auth metadata over profile table
            }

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
        <Card className="max-w-2xl mx-auto">
            <CardHeader>
                <CardTitle>Terms & Consent</CardTitle>
                <CardDescription>
                    Please review and accept our policies to continue
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    {/* Terms and Conditions */}
                    <div className="space-y-4">
                        <div className="flex items-start space-x-3">
                            <Checkbox
                                id="termsAccepted"
                                checked={termsAccepted}
                                onCheckedChange={(checked) =>
                                    setValue("termsAccepted", checked === true)
                                }
                                aria-invalid={!!errors.termsAccepted}
                            />
                            <div className="space-y-1 leading-none">
                                <Label
                                    htmlFor="termsAccepted"
                                    className="flex items-center gap-2 cursor-pointer"
                                >
                                    <DescriptionIcon className="h-4 w-4" />
                                    <span>
                                        I accept the{" "}
                                        <a
                                            href="/terms"
                                            target="_blank"
                                            className="text-primary hover:underline"
                                        >
                                            Terms and Conditions
                                        </a>{" "}
                                        *
                                    </span>
                                </Label>
                                {errors.termsAccepted && (
                                    <p className="text-sm text-destructive">
                                        {errors.termsAccepted.message}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Privacy Policy */}
                        <div className="flex items-start space-x-3">
                            <Checkbox
                                id="privacyAccepted"
                                checked={privacyAccepted}
                                onCheckedChange={(checked) =>
                                    setValue("privacyAccepted", checked === true)
                                }
                                aria-invalid={!!errors.privacyAccepted}
                            />
                            <div className="space-y-1 leading-none">
                                <Label
                                    htmlFor="privacyAccepted"
                                    className="flex items-center gap-2 cursor-pointer"
                                >
                                    <SecurityIcon className="h-4 w-4" />
                                    <span>
                                        I accept the{" "}
                                        <a
                                            href="/privacy"
                                            target="_blank"
                                            className="text-primary hover:underline"
                                        >
                                            Privacy Policy
                                        </a>{" "}
                                        *
                                    </span>
                                </Label>
                                {errors.privacyAccepted && (
                                    <p className="text-sm text-destructive">
                                        {errors.privacyAccepted.message}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Data Processing Consent */}
                        <div className="flex items-start space-x-3">
                            <Checkbox
                                id="dataProcessingAccepted"
                                checked={dataProcessingAccepted}
                                onCheckedChange={(checked) =>
                                    setValue("dataProcessingAccepted", checked === true)
                                }
                                aria-invalid={!!errors.dataProcessingAccepted}
                            />
                            <div className="space-y-1 leading-none">
                                <Label
                                    htmlFor="dataProcessingAccepted"
                                    className="flex items-center gap-2 cursor-pointer"
                                >
                                    <DescriptionIcon className="h-4 w-4" />
                                    <span>
                                        I consent to the processing of my personal data as described
                                        in the Privacy Policy *
                                    </span>
                                </Label>
                                {errors.dataProcessingAccepted && (
                                    <p className="text-sm text-destructive">
                                        {errors.dataProcessingAccepted.message}
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Optional: Communications Opt-in */}
                        <div className="flex items-start space-x-3 pt-4 border-t">
                            <Checkbox
                                id="communicationsOptIn"
                                checked={communicationsOptIn}
                                onCheckedChange={(checked) =>
                                    setValue("communicationsOptIn", checked === true)
                                }
                            />
                            <div className="space-y-1 leading-none">
                                <Label
                                    htmlFor="communicationsOptIn"
                                    className="flex items-center gap-2 cursor-pointer"
                                >
                                    <NotificationsIcon className="h-4 w-4" />
                                    <span>
                                        I would like to receive product updates, newsletters, and
                                        important announcements (optional)
                                    </span>
                                </Label>
                            </div>
                        </div>
                    </div>

                    {/* Info Alert */}
                    <Alert>
                        <SecurityIcon className="h-4 w-4" />
                        <AlertDescription>
                            <strong>Your Privacy Matters</strong>
                            <br />
                            We are committed to protecting your personal information. You can
                            withdraw consent or update your preferences anytime in your account
                            settings.
                        </AlertDescription>
                    </Alert>

                    {/* Submit Button */}
                    <div className="flex justify-end pt-4">
                        <Button
                            type="submit"
                            disabled={
                                isSaving ||
                                !termsAccepted ||
                                !privacyAccepted ||
                                !dataProcessingAccepted
                            }
                        >
                            {isSaving && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                            Accept & Continue
                        </Button>
                    </div>

                    <p className="text-xs text-center text-muted-foreground">
                        * Required fields must be accepted to continue
                    </p>
                </form>
            </CardContent>
        </Card>
    );
}
