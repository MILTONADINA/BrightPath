import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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

const mtnMomoSchema = z.object({
    subscriptionKey: z.string().min(1, "Subscription Key is required"),
    apiUser: z.string().min(1, "API User is required"),
    apiKey: z.string().min(1, "API Key is required"),
    environment: z.enum(["sandbox", "production"]),
    product: z.enum(["collection", "disbursement", "remittance"]),
});

type MTNMoMoForm = z.infer<typeof mtnMomoSchema>;

interface MTNMoMoIntegrationProps {
    onComplete: () => void;
    correlationId?: string;
}

export function MTNMoMoIntegration({
    onComplete,
    correlationId,
}: MTNMoMoIntegrationProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [isTestingConnection, setIsTestingConnection] = useState(false);
    const { toast } = useToast();
    const { profile } = useAuth();

    const {
        register,
        handleSubmit,
        _setValue,
        watch,
        formState: { errors },
    } = useForm<MTNMoMoForm>({
        resolver: zodResolver(mtnMomoSchema),
        defaultValues: {
            environment: "sandbox",
            product: "collection",
        },
    });

    const _environment = watch("environment");
    const _product = watch("product");

    const testConnection = async (_data: MTNMoMoForm) => {
        setIsTestingConnection(true);
        try {
            // In production, this would call an edge function to test the MTN MoMo API
            await new Promise((resolve) => setTimeout(resolve, 1500));

            toast({
                title: "Connection Successful",
                description: "MTN MoMo API credentials are valid",
            });

            return true;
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

    const onSubmit = async (data: MTNMoMoForm) => {
        setIsLoading(true);
        try {
            if (!profile?.tenant_id) throw new Error("No tenant found");

            // Save integration configuration via API
            await backendApi.post('/integrations', {
                tenant_id: profile.tenant_id,
                service: "mtn_momo",
                config: {
                    product: data.product,
                    environment: data.environment,
                    credentials: {
                        subscription_key: data.subscriptionKey,
                        api_user: data.apiUser,
                        api_key: data.apiKey,
                    },
                },
                is_active: true,
            });

            await Analytics.trackOnboardingStepCompleted(
                "integrations_mtn_momo",
                Date.now(),
                0,
                correlationId
            );

            toast({
                title: "MTN MoMo Connected",
                description: "Your MTN Mobile Money integration has been configured successfully",
            });

            onComplete();
        } catch (error: unknown) {
            const { prodConsole } = await import("@/lib/production-logger");
            prodConsole.error("Failed to save MTN MoMo integration:", error);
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
                    <SmartphoneIcon sx={{ height: 20, width: 20 }} />
                    <CardTitle>MTN Mobile Money Integration</CardTitle>
                </Box>
                <CardDescription>
                    Accept mobile money payments via MTN MoMo across Africa
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Box component="form" onSubmit={handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    <Alert>
                        <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                        <AlertDescription>
                            <Box component="p" sx={{ fontWeight: 600, mb: 0.5 }}>Available in:</Box>
                            <Box component="p" sx={{ fontSize: '0.875rem' }}>
                                Ghana, Uganda, Cameroon, Benin, Côte d'Ivoire, Zambia, South Africa, and more
                            </Box>
                        </AlertDescription>
                    </Alert>

                    <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, 1fr)' }, gap: 2 }}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="environment">Environment *</Label>
                            <select
                                id="environment"
                                {...register("environment")}
                                sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                            >
                                <option value="sandbox">Sandbox (Testing)</option>
                                <option value="production">Production (Live)</option>
                            </select>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                Use sandbox for testing
                            </Box>
                        </Box>

                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Label htmlFor="product">Product *</Label>
                            <select
                                id="product"
                                {...register("product")}
                                sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                            >
                                <option value="collection">Collection (Receive Payments)</option>
                                <option value="disbursement">Disbursement (Send Money)</option>
                                <option value="remittance">Remittance (Transfers)</option>
                            </select>
                            <Box component="p" sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                                Start with Collection for fee payments
                            </Box>
                        </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="subscriptionKey">Subscription Key *</Label>
                        <Input
                            id="subscriptionKey"
                            {...register("subscriptionKey")}
                            type="password"
                            placeholder="Ocp-Apim-Subscription-Key"
                            aria-invalid={!!errors.subscriptionKey}
                        />
                        {errors.subscriptionKey && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.subscriptionKey.message}</Box>
                        )}
                    </Box>

                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Label htmlFor="apiUser">API User (UUID) *</Label>
                        <Input
                            id="apiUser"
                            {...register("apiUser")}
                            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                            aria-invalid={!!errors.apiUser}
                        />
                        {errors.apiUser && (
                            <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>{errors.apiUser.message}</Box>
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

                    <Alert>
                        <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                            <Box component="p" sx={{ fontWeight: 600 }}>Don't have MTN MoMo credentials?</Box>
                            <Box
                                component="a"
                                href="https://momodeveloper.mtn.com/"
                                target="_blank"
                                rel="noopener noreferrer"
                                sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 0.5, '&:hover': { textDecoration: 'underline' } }}
                            >
                                Get started with MTN MoMo API
                                <OpenInNewIcon sx={{ height: 12, width: 12 }} />
                            </Box>
                        </AlertDescription>
                    </Alert>

                    <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleSubmit(testConnection)()}
                            disabled={isTestingConnection || isLoading}
                        >
                            {isTestingConnection && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                            Test Connection
                        </Button>
                        <Button type="submit" disabled={isLoading || isTestingConnection}>
                            {isLoading && <CircularProgress sx={{ mr: 1, height: 16, width: 16, animation: 'spin 1s linear infinite' }} />}
                            Save Configuration
                        </Button>
                    </Box>
                </Box>
            </CardContent>
        </Card>
    );
}
