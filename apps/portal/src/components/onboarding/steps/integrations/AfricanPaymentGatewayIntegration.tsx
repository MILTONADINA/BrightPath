import CreditCardIcon from "@mui/icons-material/CreditCard";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Box } from "@mui/material";

interface AfricanPaymentGatewayProps {
    onComplete: () => void;
    correlationId?: string;
}

/**
 * Flutterwave & Paystack are not yet available for launch.
 *
 * The live payment flow relies on the secure `initiate-*-payment` Supabase edge
 * functions (M-Pesa, Airtel, MTN, Stripe). There are NO initiate-flutterwave or
 * initiate-paystack edge functions, so allowing a school to configure these
 * providers would let them save credentials for a gateway that can never
 * actually process a payment. Until those edge functions exist, this step
 * presents a "Coming soon" state instead of a credential form.
 *
 * `onComplete` / `correlationId` are kept in the props contract so the parent
 * onboarding step (IntegrationsStep) can continue to render this without change
 * once the providers are enabled.
 */
export function AfricanPaymentGatewayIntegration(
    _props: AfricanPaymentGatewayProps,
) {
    return (
        <Card>
            <CardHeader>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <CreditCardIcon sx={{ height: 20, width: 20 }} />
                    <CardTitle>African Payment Gateways</CardTitle>
                    <Badge variant="secondary">Coming soon</Badge>
                </Box>
                <CardDescription>
                    Card and pan-African payment methods via Flutterwave and Paystack
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Alert>
                    <CreditCardIcon sx={{ height: 16, width: 16 }} />
                    <AlertDescription>
                        <Box component="p" sx={{ fontWeight: 600, mb: 0.5 }}>
                            Flutterwave and Paystack are coming soon
                        </Box>
                        <Box component="p" sx={{ fontSize: "0.875rem" }}>
                            These gateways are not yet available. In the meantime you can
                            accept payments with M-Pesa, Airtel Money, MTN MoMo and Stripe,
                            which are fully supported. We will enable Flutterwave and
                            Paystack once their secure payment processing is live.
                        </Box>
                    </AlertDescription>
                </Alert>
            </CardContent>
        </Card>
    );
}
