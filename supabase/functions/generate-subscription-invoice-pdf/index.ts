import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.58.0'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { invoiceId } = await req.json()

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Fetch invoice with related data
    const { data: invoice, error: invoiceError } = await supabase
      .from('subscription_invoices')
      .select(`
        *,
        plan_instances (
          organization_id,
          tenant_id,
          template_snapshot
        )
      `)
      .eq('id', invoiceId)
      .single()

    if (invoiceError) throw invoiceError

    // Fetch organization details
    const { data: org, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', invoice.plan_instances.organization_id)
      .single()

    if (orgError) throw orgError

    // Fetch tenant details if available
    let tenant = null
    if (invoice.plan_instances.tenant_id) {
      const { data } = await supabase
        .from('tenants')
        .select('*')
        .eq('id', invoice.plan_instances.tenant_id)
        .single()
      tenant = data
    }

    // Generate HTML for PDF
    const html = generateInvoiceHTML(invoice, org, tenant)

    // Use a PDF generation service or library
    // For now, we'll return base64 encoded HTML (you'd integrate with a real PDF service)
    const pdf = btoa(html)

    return new Response(
      JSON.stringify({
        pdf,
        filename: `${invoice.invoice_number}.pdf`,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  } catch (error) {
    console.error('PDF generation error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Unknown error'
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

interface InvoiceLineItem {
  amount: number;
  description?: string;
  quantity?: number;
}

interface SubscriptionInvoice {
  invoice_number: string;
  line_items?: InvoiceLineItem[];
  total_amount: number;
  subtotal: number | null; // Required field (can be null)
  tax_amount: number | null; // Required field (can be null)
  paid_amount: number | null; // Required field (can be null)
  due_date?: string | null;
  created_at?: string;
  billing_period_start: string; // Required - NOT NULL in database
  billing_period_end: string; // Required - NOT NULL in database
  currency: string; // Required - NOT NULL in database
  plan_instances?: {
    organization_id: string;
    tenant_id?: string | null;
    template_snapshot?: unknown;
  };
}

interface Organization {
  name: string;
  billing_contact_email?: string | null;
  billing_contact_phone?: string | null;
  currency: string; // Required - NOT NULL in database
  address?: string;
  email?: string;
}

interface Tenant {
  name?: string;
  address?: string;
}

function generateInvoiceHTML(invoice: SubscriptionInvoice, org: Organization, tenant: Tenant | null) {
  const lineItems = invoice.line_items || []
  const subtotal = lineItems.reduce((sum: number, item: InvoiceLineItem) => sum + (item.amount || 0), 0)

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; padding: 40px; }
        .header { text-align: center; margin-bottom: 30px; }
        .header h1 { color: #333; margin: 0; }
        .invoice-details { margin-bottom: 30px; }
        .invoice-details table { width: 100%; }
        .invoice-details td { padding: 5px; }
        .line-items { margin: 30px 0; }
        .line-items table { width: 100%; border-collapse: collapse; }
        .line-items th { background: #f5f5f5; padding: 10px; text-align: left; border-bottom: 2px solid #ddd; }
        .line-items td { padding: 10px; border-bottom: 1px solid #eee; }
        .totals { text-align: right; margin-top: 20px; }
        .totals table { margin-left: auto; }
        .totals td { padding: 5px 10px; }
        .total-row { font-weight: bold; font-size: 1.2em; border-top: 2px solid #333; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>SUBSCRIPTION INVOICE</h1>
        <p>${invoice.invoice_number}</p>
      </div>

      <div class="invoice-details">
        <table>
          <tr>
            <td><strong>Bill To:</strong></td>
            <td><strong>Invoice Date:</strong></td>
          </tr>
          <tr>
            <td>${org.name}<br>${tenant?.name || ''}</td>
            <td>${invoice.created_at ? new Date(invoice.created_at).toLocaleDateString() : 'N/A'}</td>
          </tr>
          <tr>
            <td>${org.billing_contact_email || ''}<br>${org.billing_contact_phone || ''}</td>
            <td><strong>Due Date:</strong><br>${invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : 'N/A'}</td>
          </tr>
        </table>
      </div>

      <div class="line-items">
        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Quantity</th>
              <th style="text-align: right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${lineItems.map((item: InvoiceLineItem) => `
              <tr>
                <td>${item.description || 'N/A'}</td>
                <td>${item.quantity || 1}</td>
                <td style="text-align: right;">${org.currency || invoice.currency || 'KES'} ${item.amount.toLocaleString()}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <div class="totals">
        <table>
          <tr>
            <td>Subtotal:</td>
            <td>${org.currency || invoice.currency} ${(invoice.subtotal ?? 0).toLocaleString()}</td>
          </tr>
          ${invoice.tax_amount ? `
          <tr>
            <td>Tax:</td>
            <td>${org.currency || invoice.currency} ${invoice.tax_amount.toLocaleString()}</td>
          </tr>
          ` : ''}
          <tr class="total-row">
            <td>Total:</td>
            <td>${org.currency || invoice.currency} ${invoice.total_amount.toLocaleString()}</td>
          </tr>
          <tr>
            <td>Paid:</td>
            <td>${org.currency || invoice.currency} ${(invoice.paid_amount ?? 0).toLocaleString()}</td>
          </tr>
          <tr style="font-weight: bold; color: #d9534f;">
            <td>Balance Due:</td>
            <td>${org.currency || invoice.currency} ${(invoice.total_amount - (invoice.paid_amount ?? 0)).toLocaleString()}</td>
          </tr>
        </table>
      </div>

      <div style="margin-top: 50px; font-size: 0.9em; color: #666;">
        ${invoice.billing_period_start && invoice.billing_period_end ? `
        <p>Billing Period: ${new Date(invoice.billing_period_start).toLocaleDateString()} - ${new Date(invoice.billing_period_end).toLocaleDateString()}</p>
        ` : ''}
        <p>Thank you for your business!</p>
      </div>
    </body>
    </html>
  `
}
