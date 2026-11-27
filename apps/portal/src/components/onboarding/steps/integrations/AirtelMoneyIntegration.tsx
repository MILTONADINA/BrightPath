import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PhoneIcon from "@mui/icons-material/Phone";
import { Controller, useForm } from "react-hook-form";
import { zodFormResolver } from "@/lib/forms/zodFormResolver";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/useToast";
import { Analytics } from "@/lib/analytics";
import { useAuth } from "@/contexts/AuthContext";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";

const airtelMoneySchema = z.object({
    merchantId: z.string().min(1, "Merchant ID is required"),
    apiKey: z.string().min(1, "API Key is required"),
    apiSecret: z.string().min(1, "API Secret is required"),
    environment: z.enum(["sandbox", "production"]),
});

type AirtelMoneyForm = z.infer<typeof airtelMoneySchema>;

interface AirtelMoneyIntegrationProps {
    onComplete: () => void;
    correlationId?: string;
}

export function AirtelMoneyIntegration({
    onComplete,
    correlationId,
}: AirtelMoneyIntegrationProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [isTestingConnection, setIsTestingConnection] = useState(false);
    const { toast } = useToast();
    const { profile } = useAuth();

    const {
        register,
        handleSubmit,
        control,
        formState: { errors },
    } = useForm<AirtelMoneyForm>({
        resolver: zodFormResolver(airtelMoneySchema),
        defaultValues: {
            environment: "sandbox",
        },
    });

    const testConnection = async (data: AirtelMoneyForm) => {
        setIsTestingConnection(true);
        try {
            // Real server-side probe of the Airtel Money API (never fake success).
            const { data: result } = await backendApi.post<{
                success: boolean;
                message?: string;
                error?: string;
            }>("/integrations/test/airtel", {
                provider: "airtel_money",
                credentials: {
                    merchant_id: data.merchantId,
                    environment: data.environment,
                    api_key: data.apiKey,
                    api_secret: data.apiSecret,
                },
            });

            if (result?.success === true) {
                toast({
                    title: "Connection Successful",
                    description: result.message || "Airtel Money API credentials are valid",
                });
                return true;
            }

            toast({
                title: "Connection Failed",
                description: result?.error || result?.message || "Invalid credentials",
                variant: "destructive",
            });
            return false;
        } catch (error) {
            toast({
                title: "Connection Failed",
                description: error instanceof Error ? error.message : "Invalid credentials",
                variant: "destructive",
            });
            return false;
        } finally {
            setIsTestingConnection(false);
        }
    };

    const onSubmit = async (data: AirtelMoneyForm) => {
        setIsLoading(true);
        try {
            if (!profile?.tenant_id) throw new Error("No tenant found");

            // Save integration configuration via API
            await backendApi.post('/integrations/credentials', {
                type: "payment",
                provider: "airtel_money",
                credentials: {
                    merchant_id: data.merchantId,
                    environment: data.environment,
                    api_key: data.apiKey,
                    api_secret: data.apiSecret,
                },
            });

            await Analytics.trackOnboardingStepCompleted(
                "integrations_airtel_money",
                Date.now(),
                0,
                correlationId ?? crypto.randomUUID()
            );

            toast({
                title: "Airtel Money Connected",
                description: "Your Airtel Money integration has been configured successfully",
            });

            onComplete();
        } catch (error: unknown) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error("Failed to save Airtel Money integration:", error);
            toast({
                title: "Error",
                description:
                    error instanceof Error
                        ? error.message
                        : "Failed to save integration",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Card>
            <CardHeader>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <PhoneIcon sx={{ height: 20, width: 20 }} />
                    <CardTitle>Airtel Money Integration</CardTitle>
                </Box>
                <CardDescription>
                    Accept mobile money payments via Airtel Money across Africa
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Box component="form" onSubmit={(e) => { void handleSubmit(onSubmit)(e); }} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Alert>
                        <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>
                            <Box component="p" sx={{ fontWeight: 600, mb: 0.5 }}>Available in:</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem' }}>
                                Kenya, Tanzania, Uganda, Rwanda, Zambia, Malawi, Nigeria, Chad, Madagascar, DRC, and more
                            </Box>
                        </AlertDescription>
                    </Alert>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="environment">Environment *</Label>
                        <Controller
                            control={control}
                            name="environment"
                            render={({ field }) => (
                                <TextField {...field} id="environment" select size="small">
                                    <MenuItem value="sandbox">Sandbox (Testing)</MenuItem>
                                    <MenuItem value="production">Production (Live)</MenuItem>
                                </TextField>
                            )}
                        />
                        <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                            Use sandbox for testing, production for live payments
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="merchantId">Merchant ID *</Label>
                        <Input
                            id="merchantId"
                            {...register("merchantId")}
                            placeholder="Enter your Airtel Money Merchant ID"
                            aria-invalid={!!errors.merchantId}
                        />
                        {errors.merchantId && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.merchantId.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="apiKey">API Key *</Label>
                        <Input
                            id="apiKey"
                            {...register("apiKey")}
                            type="password"
                            placeholder="Enter your API Key"
                            aria-invalid={!!errors.apiKey}
                        />
                        {errors.apiKey && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.apiKey.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="apiSecret">API Secret *</Label>
                        <Input
                            id="apiSecret"
                            {...register("apiSecret")}
                            type="password"
                            placeholder="Enter your API Secret"
                            aria-invalid={!!errors.apiSecret}
                        />
                        {errors.apiSecret && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.apiSecret.message}</Box>
                        )}
                    </Box>

                    <Alert>
                        <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Box component="p" sx={{ fontWeight: 600 }}>Don't have Airtel Money credentials?</Box>
                            <Box
                                component="a"
                                href="https://developers.airtel.africa/"
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 0.5, '&:hover': { textDecoration: 'underline' } }}
                            >
                                Get started with Airtel Money API
                                <OpenInNewIcon sx={{ height: 12, width: 12 }} />
                            </Box>
                        </AlertDescription>
                    </Alert>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => { void handleSubmit(testConnection)(); }}
                            disabled={isTestingConnection || isLoading}
                        >
                            {isTestingConnection && <CircularProgress size={16} sx={{ mr: 1 }} />}
                            Test Connection
                        </Button>
                        <Button type="submit" disabled={isLoading || isTestingConnection}>
                            {isLoading && <CircularProgress size={16} sx={{ mr: 1 }} />}
                            Save Configuration
                        </Button>
                    </Box>
                </Box>
            </CardContent>
        </Card>
    );
}
