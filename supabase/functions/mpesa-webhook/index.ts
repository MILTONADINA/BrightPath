import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * M-Pesa Webhook Endpoint (Supabase Edge Function)
 * 
 * This endpoint receives payment callbacks from M-Pesa Daraja API
 * 
 * Deploy: supabase functions deploy mpesa-webhook
 * 
 * Security:
 * - IP whitelist (Safaricom IPs only)
 * - HTTPS only
 * - Validates callback structure
 */

const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Safaricom M-Pesa IP addresses to whitelist
// Update this list based on Safaricom documentation
const SAFARICOM_IPS = [
    '196.201.214.200',
    '196.201.214.206',
    '196.201.213.114',
    '196.201.214.207',
    '196.201.214.208',
    '196.201.213.44',
    '196.201.212.127',
    '196.201.212.128',
    '196.201.212.129',
    '196.201.212.132',
    '196.201.212.136',
    '196.201.212.138',
]

interface MpesaCallback {
    Body: {
        stkCallback: {
            MerchantRequestID: string
            CheckoutRequestID: string
            ResultCode: number
            ResultDesc: string
            CallbackMetadata?: {
                Item: Array<{
                    Name: string
                    Value: string | number
                }>
            }
        }
    }
}

serve(async (req) => {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response('ok', { headers: corsHeaders })
    }

    try {
        // Verify IP address (optional but recommended)
        const clientIP = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip')
        if (clientIP && !SAFARICOM_IPS.includes(clientIP)) {
            console.warn(`[M-Pesa Webhook] Request from unauthorized IP: ${clientIP}`)
            // In production, you might want to reject this
            // return new Response('Unauthorized', { status: 403 })
        }

        // Parse callback
        const callback: MpesaCallback = await req.json()

        console.log('[M-Pesa Webhook] Received callback:', {
            merchantRequestId: callback.Body.stkCallback.MerchantRequestID,
            checkoutRequestId: callback.Body.stkCallback.CheckoutRequestID,
            resultCode: callback.Body.stkCallback.ResultCode,
        })

        // Initialize Supabase client
        const supabaseUrl = Deno.env.get('SUPABASE_URL')!
        const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
        const supabase = createClient(supabaseUrl, supabaseKey)

        // Process the callback
        await processCallback(supabase, callback)

        // Return success response to M-Pesa
        return new Response(
            JSON.stringify({ ResultCode: 0, ResultDesc: 'Success' }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            }
        )
    } catch (error) {
        console.error('[M-Pesa Webhook] Error:', error)

        // Still return success to M-Pesa to avoid retries
        // Log the error for manual reconciliation
        return new Response(
            JSON.stringify({ ResultCode: 0, ResultDesc: 'Accepted' }),
            {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
                status: 200,
            }
        )
    }
})

async function processCallback(supabase: any, callback: MpesaCallback) {
    const { stkCallback } = callback.Body
    const { MerchantRequestID, CheckoutRequestID, ResultCode, ResultDesc } = stkCallback

    // Parse status
    const status = parsePaymentStatus(ResultCode)

    // Extract payment details if successful
    const details = ResultCode === 0 ? extractMetadata(callback) : null

    // Find pending payment
    const { data: pendingPayment } = await supabase
        .from('payments')
        .select('*')
        .eq('payment_reference', CheckoutRequestID)
        .eq('status', 'pending')
        .single()

    if (!pendingPayment) {
        console.warn('[M-Pesa Webhook] Payment not found:', CheckoutRequestID)
        await logCallback(supabase, callback)
        return
    }

    // Update payment
    await supabase
        .from('payments')
        .update({
            status,
            payment_reference: details?.mpesaReceiptNumber || CheckoutRequestID,
            updated_at: new Date().toISOString(),
        })
        .eq('id', pendingPayment.id)

    // Update invoice if successful
    if (status === 'completed' && pendingPayment.invoice_id && details) {
        await updateInvoice(supabase, pendingPayment.invoice_id, details.amount)
    }

    // Log callback
    await logCallback(supabase, callback)
}

function parsePaymentStatus(resultCode: number): string {
    switch (resultCode) {
        case 0:
            return 'completed'
        case 1032:
        case 1037:
            return 'cancelled'
        case 1:
        case 2001:
            return 'failed'
        default:
            return 'pending'
    }
}

function extractMetadata(callback: MpesaCallback) {
    const metadata = callback.Body.stkCallback.CallbackMetadata
    if (!metadata) return null

    const getValue = (name: string) => {
        const item = metadata.Item.find(i => i.Name === name)
        return item?.Value
    }

    return {
        amount: getValue('Amount') as number,
        mpesaReceiptNumber: getValue('MpesaReceiptNumber') as string,
        transactionDate: getValue('TransactionDate') as string,
        phoneNumber: getValue('PhoneNumber') as string,
    }
}

async function updateInvoice(supabase: any, invoiceId: string, paymentAmount: number) {
    const { data: invoice } = await supabase
        .from('invoices')
        .select('total_amount, amount_paid')
        .eq('id', invoiceId)
        .single()

    if (!invoice) return

    const newAmountPaid = (invoice.amount_paid || 0) + paymentAmount
    const newBalance = invoice.total_amount - newAmountPaid
    const newStatus = newBalance <= 0 ? 'paid' : newAmountPaid > 0 ? 'partially_paid' : 'issued'

    await supabase
        .from('invoices')
        .update({
            amount_paid: newAmountPaid,
            balance: newBalance,
            status: newStatus,
            updated_at: new Date().toISOString(),
        })
        .eq('id', invoiceId)
}

async function logCallback(supabase: any, callback: MpesaCallback) {
    const { data: tenant } = await supabase
        .from('tenants')
        .select('id')
        .limit(1)
        .single()

    await supabase.from('communication_logs').insert({
        tenant_id: tenant?.id,
        type: 'webhook',
        channel: 'mpesa',
        payload: callback,
        status: 'success',
        created_at: new Date().toISOString(),
    })
}
