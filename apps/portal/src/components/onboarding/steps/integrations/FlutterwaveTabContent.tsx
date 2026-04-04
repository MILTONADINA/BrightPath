import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import type { FlutterwaveForm } from "./paymentGatewaySchemas";

interface FlutterwaveTabContentProps {
    form: UseFormReturn<FlutterwaveForm>;
    onSubmit: (data: FlutterwaveForm) => void;
    onTestConnection: () => void;
    isLoading: boolean;
    isTestingConnection: boolean;
}

export function FlutterwaveTabContent({
    form,
    onSubmit,
    onTestConnection,
    isLoading,
    isTestingConnection,
}: FlutterwaveTabContentProps) {
    return (
        <>
            <Alert>
                <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                    <Box component="p" sx={{ fontWeight: 600, mb: 0.5 }}>Flutterwave supports:</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                        Cards, Mobile Money, Bank Transfers, USSD across 30+ African countries
                    </Box>
                </AlertDescription>
            </Alert>

            <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="flw-environment">Environment *</Label>
                    <select
                        id="flw-environment"
                        {...form.register("environment")}
                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                    >
                        <option value="test">Test Mode</option>
                        <option value="live">Live Mode</option>
                    </select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="flw-publicKey">Public Key *</Label>
                    <Input
                        id="flw-publicKey"
                        {...form.register("publicKey")}
                        placeholder="FLWPUBK-xxxxxxxxxx"
                    />
                    {form.formState.errors.publicKey && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                            {form.formState.errors.publicKey.message}
                        </Box>
                    )}
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="flw-secretKey">Secret Key *</Label>
                    <Input
                        id="flw-secretKey"
                        {...form.register("secretKey")}
                        type="password"
                        placeholder="FLWSECK-xxxxxxxxxx"
                    />
                    {form.formState.errors.secretKey && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                            {form.formState.errors.secretKey.message}
                        </Box>
                    )}
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="flw-encryptionKey">Encryption Key *</Label>
                    <Input
                        id="flw-encryptionKey"
                        {...form.register("encryptionKey")}
                        type="password"
                        placeholder="FLWSECK_TESTxxxxxxxxxx"
                    />
                    {form.formState.errors.encryptionKey && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                            {form.formState.errors.encryptionKey.message}
                        </Box>
                    )}
                </Box>

                <Alert>
                    <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box component="p" sx={{ fontWeight: 600 }}>Don't have Flutterwave credentials?</Box>
                        <Box
                            component="a"
                            href="https://dashboard.flutterwave.com/signup"
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 0.5, '&:hover': { textDecoration: 'underline' } }}
                        >
                            Sign up for Flutterwave
                            <OpenInNewIcon sx={{ height: 12, width: 12 }} />
                        </Box>
                    </AlertDescription>
                </Alert>

                <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onTestConnection}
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
        </>
    );
}
