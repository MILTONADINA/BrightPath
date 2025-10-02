import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
  Row,
  Column,
} from 'npm:@react-email/components@0.0.22'
import * as React from 'npm:react@18.3.1'

interface PaymentReceivedEmailProps {
  organizationName: string
  invoiceNumber: string
  paymentAmount: number
  paymentMethod: string
  paymentReference: string
  currency: string
  remainingBalance: number
}

export const PaymentReceivedEmail = ({
  organizationName,
  invoiceNumber,
  paymentAmount,
  paymentMethod,
  paymentReference,
  currency,
  remainingBalance,
}: PaymentReceivedEmailProps) => (
  <Html>
    <Head />
    <Preview>Payment received for invoice {invoiceNumber}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Payment Received</Heading>
        
        <Text style={text}>Dear {organizationName},</Text>
        
        <Text style={text}>
          We have successfully received your payment. Thank you!
        </Text>

        <Section style={paymentBox}>
          <Row>
            <Column>
              <Text style={label}>Invoice Number</Text>
              <Text style={value}>{invoiceNumber}</Text>
            </Column>
            <Column align="right">
              <Text style={label}>Payment Amount</Text>
              <Text style={valueAmount}>{currency} {paymentAmount.toLocaleString()}</Text>
            </Column>
          </Row>
          <Row style={{marginTop: '20px'}}>
            <Column>
              <Text style={label}>Payment Method</Text>
              <Text style={value}>{paymentMethod}</Text>
            </Column>
            <Column align="right">
              <Text style={label}>Reference</Text>
              <Text style={value}>{paymentReference}</Text>
            </Column>
          </Row>
          {remainingBalance > 0 && (
            <Row style={{marginTop: '20px'}}>
              <Column>
                <Text style={label}>Remaining Balance</Text>
                <Text style={valueWarning}>{currency} {remainingBalance.toLocaleString()}</Text>
              </Column>
            </Row>
          )}
        </Section>

        {remainingBalance === 0 ? (
          <Text style={{...text, color: '#22c55e', fontWeight: 'bold'}}>
            ✓ Invoice fully paid
          </Text>
        ) : (
          <Text style={text}>
            A balance of {currency} {remainingBalance.toLocaleString()} remains on this invoice.
          </Text>
        )}

        <Text style={footer}>
          This is an automated receipt. Please keep it for your records.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default PaymentReceivedEmail

const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
}

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  marginBottom: '64px',
}

const h1 = {
  color: '#22c55e',
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '40px 0',
  padding: '0',
  textAlign: 'center' as const,
}

const text = {
  color: '#333',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '16px 0',
}

const label = {
  color: '#666',
  fontSize: '12px',
  fontWeight: 'bold',
  textTransform: 'uppercase' as const,
  margin: '0 0 5px',
}

const value = {
  color: '#333',
  fontSize: '16px',
  margin: '0',
}

const valueAmount = {
  color: '#22c55e',
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '0',
}

const valueWarning = {
  color: '#f59e0b',
  fontSize: '18px',
  fontWeight: 'bold',
  margin: '0',
}

const paymentBox = {
  background: '#f6f9fc',
  border: '1px solid #e6ebf1',
  borderRadius: '8px',
  padding: '24px',
  margin: '24px 0',
}

const footer = {
  color: '#8898aa',
  fontSize: '12px',
  lineHeight: '16px',
  marginTop: '32px',
  textAlign: 'center' as const,
}
