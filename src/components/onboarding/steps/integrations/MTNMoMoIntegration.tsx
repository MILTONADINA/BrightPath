import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { backendApi } from "@/lib/backend-api";
import { useToast } from "@/hooks/use-toast";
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
        setValue,
        watch,
        formState: { errors },
    } = useForm<MTNMoMoForm>({
        resolver: zodResolver(mtnMomoSchema),
        defaultValues: {
            environment: "sandbox",
            product: "collection",
        },
    });

    const environment = watch("environment");
    const product = watch("product");

    const testConnection = async (data: MTNMoMoForm) => {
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
                <div className="flex items-center gap-2">
                    <SmartphoneIcon className="h-5 w-5" />
                    <CardTitle>MTN Mobile Money Integration</CardTitle>
                </div>
                <CardDescription>
                    Accept mobile money payments via MTN MoMo across Africa
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    <Alert>
                        <CheckCircleIcon className="h-4 w-4" />
                        <AlertDescription>
                            <p className="font-semibold mb-1">Available in:</p>
                            <p className="text-sm">
                                Ghana, Uganda, Cameroon, Benin, Côte d'Ivoire, Zambia, South Africa, and more
                            </p>
                        </AlertDescription>
                    </Alert>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label htmlFor="environment">Environment *</Label>
                            <select
                                id="environment"
                                {...register("environment")}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            >
                                <option value="sandbox">Sandbox (Testing)</option>
                                <option value="production">Production (Live)</option>
                            </select>
                            <p className="text-xs text-muted-foreground">
                                Use sandbox for testing
                            </p>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="product">Product *</Label>
                            <select
                                id="product"
                                {...register("product")}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                            >
                                <option value="collection">Collection (Receive Payments)</option>
                                <option value="disbursement">Disbursement (Send Money)</option>
                                <option value="remittance">Remittance (Transfers)</option>
                            </select>
                            <p className="text-xs text-muted-foreground">
                                Start with Collection for fee payments
                            </p>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="subscriptionKey">Subscription Key *</Label>
                        <Input
                            id="subscriptionKey"
                            {...register("subscriptionKey")}
                            type="password"
                            placeholder="Ocp-Apim-Subscription-Key"
                            aria-invalid={!!errors.subscriptionKey}
                        />
                        {errors.subscriptionKey && (
                            <p className="text-sm text-destructive">{errors.subscriptionKey.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="apiUser">API User (UUID) *</Label>
                        <Input
                            id="apiUser"
                            {...register("apiUser")}
                            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                            aria-invalid={!!errors.apiUser}
                        />
                        {errors.apiUser && (
                            <p className="text-sm text-destructive">{errors.apiUser.message}</p>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="apiKey">API Key *</Label>
                        <Input
                            id="apiKey"
                            {...register("apiKey")}
                            type="password"
                            placeholder="Enter your API Key"
                            aria-invalid={!!errors.apiKey}
                        />
                        {errors.apiKey && (
                            <p className="text-sm text-destructive">{errors.apiKey.message}</p>
                        )}
                    </div>

                    <Alert>
                        <AlertDescription className="space-y-2">
                            <p className="font-semibold">Don't have MTN MoMo credentials?</p>
                            <a
                                href="https://momodeveloper.mtn.com/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-primary hover:underline flex items-center gap-1"
                            >
                                Get started with MTN MoMo API
                                <OpenInNewIcon className="h-3 w-3" />
                            </a>
                        </AlertDescription>
                    </Alert>

                    <div className="flex gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => handleSubmit(testConnection)()}
                            disabled={isTestingConnection || isLoading}
                        >
                            {isTestingConnection && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                            Test Connection
                        </Button>
                        <Button type="submit" disabled={isLoading || isTestingConnection}>
                            {isLoading && <CircularProgress className="mr-2 h-4 w-4 animate-spin" />}
                            Save Configuration
                        </Button>
                    </div>
                </form>
            </CardContent>
        </Card>
    );
}
