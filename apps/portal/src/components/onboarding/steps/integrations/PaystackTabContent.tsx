import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CircularProgress from "@mui/material/CircularProgress";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Box } from "@mui/material";
import type { PaystackForm } from "./paymentGatewaySchemas";

interface PaystackTabContentProps {
    form: UseFormReturn<PaystackForm>;
    onSubmit: (data: PaystackForm) => void;
    onTestConnection: () => void;
    isLoading: boolean;
    isTestingConnection: boolean;
}

export function PaystackTabContent({
    form,
    onSubmit,
    onTestConnection,
    isLoading,
    isTestingConnection,
}: PaystackTabContentProps) {
    return (
        <>
            <Alert>
                <CheckCircleIcon sx={{ height: 16, width: 16 }} />
                <AlertDescription>
                    <Box component="p" sx={{ fontWeight: 600, mb: 0.5 }}>Paystack supports:</Box>
                    <Box component="p" sx={{ fontSize: '0.875rem' }}>
                        Cards, Bank Transfers, Mobile Money, USSD in Nigeria, Ghana, South Africa, Kenya
                    </Box>
                </AlertDescription>
            </Alert>

            <Box component="form" onSubmit={form.handleSubmit(onSubmit)} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="ps-environment">Environment *</Label>
                    <select
                        id="ps-environment"
                        {...form.register("environment")}
                        sx={{ display: 'flex', height: 40, width: '100%', borderRadius: 1, border: 1, borderColor: 'divider', bgcolor: 'background.default', px: 1.5, py: 1, fontSize: '0.875rem' }}
                    >
                        <option value="test">Test Mode</option>
                        <option value="live">Live Mode</option>
                    </select>
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="ps-publicKey">Public Key *</Label>
                    <Input
                        id="ps-publicKey"
                        {...form.register("publicKey")}
                        placeholder="pk_test_xxxxxxxxxx"
                    />
                    {form.formState.errors.publicKey && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                            {form.formState.errors.publicKey.message}
                        </Box>
                    )}
                </Box>

                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Label htmlFor="ps-secretKey">Secret Key *</Label>
                    <Input
                        id="ps-secretKey"
                        {...form.register("secretKey")}
                        type="password"
                        placeholder="sk_test_xxxxxxxxxx"
                    />
                    {form.formState.errors.secretKey && (
                        <Box component="p" sx={{ fontSize: '0.875rem', color: 'error.main' }}>
                            {form.formState.errors.secretKey.message}
                        </Box>
                    )}
                </Box>

                <Alert>
                    <AlertDescription sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        <Box component="p" sx={{ fontWeight: 600 }}>Don't have Paystack credentials?</Box>
                        <Box
                            component="a"
                            href="https://dashboard.paystack.com/signup"
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{ fontSize: '0.875rem', color: 'primary.main', display: 'flex', alignItems: 'center', gap: 0.5, '&:hover': { textDecoration: 'underline' } }}
                        >
                            Sign up for Paystack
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
