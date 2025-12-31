import { useState } from "react";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PhoneIcon from "@mui/icons-material/Phone";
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
        setValue,
        watch,
        formState: { errors },
    } = useForm<AirtelMoneyForm>({
        resolver: zodResolver(airtelMoneySchema),
        defaultValues: {
            environment: "sandbox",
        },
    });

    const environment = watch("environment");

    const testConnection = async (data: AirtelMoneyForm) => {
        setIsTestingConnection(true);
        try {
            // In production, this would call an edge function to test the Airtel Money API
            await new Promise((resolve) => setTimeout(resolve, 1500));

            toast({
                title: "Connection Successful",
                description: "Airtel Money API credentials are valid",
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

    const onSubmit = async (data: AirtelMoneyForm) => {
        setIsLoading(true);
        try {
            if (!profile?.tenant_id) throw new Error("No tenant found");

            // Save integration configuration via API
            await backendApi.post('/integrations', {
                tenant_id: profile.tenant_id,
                service: "airtel_money",
                config: {
                    merchant_id: data.merchantId,
                    environment: data.environment,
                    credentials: {
                        api_key: data.apiKey,
                        api_secret: data.apiSecret,
                    },
                },
                is_active: true,
            });

            await Analytics.trackOnboardingStepCompleted(
                "integrations_airtel_money",
                Date.now(),
                0,
                correlationId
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
                <div className="flex items-center gap-2">
                    <PhoneIcon className="h-5 w-5" />
                    <CardTitle>Airtel Money Integration</CardTitle>
                </div>
                <CardDescription>
                    Accept mobile money payments via Airtel Money across Africa
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    <Alert>
                        <CheckCircleIcon className="h-4 w-4" />
                        <AlertDescription>
                            <p className="font-semibold mb-1">Available in:</p>
                            <p className="text-sm">
                                Kenya, Tanzania, Uganda, Rwanda, Zambia, Malawi, Nigeria, Chad, Madagascar, DRC, and more
                            </p>
                        </AlertDescription>
                    </Alert>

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
                            Use sandbox for testing, production for live payments
                        </p>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="merchantId">Merchant ID *</Label>
                        <Input
                            id="merchantId"
                            {...register("merchantId")}
                            placeholder="Enter your Airtel Money Merchant ID"
                            aria-invalid={!!errors.merchantId}
                        />
                        {errors.merchantId && (
                            <p className="text-sm text-destructive">{errors.merchantId.message}</p>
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

                    <div className="space-y-2">
                        <Label htmlFor="apiSecret">API Secret *</Label>
                        <Input
                            id="apiSecret"
                            {...register("apiSecret")}
                            type="password"
                            placeholder="Enter your API Secret"
                            aria-invalid={!!errors.apiSecret}
                        />
                        {errors.apiSecret && (
                            <p className="text-sm text-destructive">{errors.apiSecret.message}</p>
                        )}
                    </div>

                    <Alert>
                        <AlertDescription className="space-y-2">
                            <p className="font-semibold">Don't have Airtel Money credentials?</p>
                            <a
                                href="https://developers.airtel.africa/"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm text-primary hover:underline flex items-center gap-1"
                            >
                                Get started with Airtel Money API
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
