import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Section,
  Text,
  Row,
  Column,
} from 'npm:@react-email/components@0.0.22'
import * as React from 'npm:react@18.3.1'

interface SubscriptionInvoiceEmailProps {
  organizationName: string
  invoiceNumber: string
  totalAmount: number
  dueDate: string
  invoiceUrl: string
  currency: string
}

export const SubscriptionInvoiceEmail = ({
  organizationName,
  invoiceNumber,
  totalAmount,
  dueDate,
  invoiceUrl,
  currency,
}: SubscriptionInvoiceEmailProps) => (
  <Html>
    <Head />
    <Preview>New subscription invoice {invoiceNumber}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>Subscription Invoice</Heading>
        
        <Text style={text}>Dear {organizationName},</Text>
        
        <Text style={text}>
          A new subscription invoice has been generated for your account.
        </Text>

        <Section style={invoiceBox}>
          <Row>
            <Column>
              <Text style={label}>Invoice Number</Text>
              <Text style={value}>{invoiceNumber}</Text>
            </Column>
            <Column align="right">
              <Text style={label}>Amount Due</Text>
              <Text style={valueAmount}>{currency} {totalAmount.toLocaleString()}</Text>
            </Column>
          </Row>
          <Row style={{marginTop: '20px'}}>
            <Column>
              <Text style={label}>Due Date</Text>
              <Text style={value}>{new Date(dueDate).toLocaleDateString()}</Text>
            </Column>
          </Row>
        </Section>

        <Link
          href={invoiceUrl}
          target="_blank"
          style={button}
        >
          View Invoice
        </Link>

        <Text style={text}>
          Please ensure payment is made by the due date to avoid service interruption.
        </Text>

        <Text style={{...text, marginTop: '30px', color: '#666'}}>
          If you have any questions about this invoice, please contact our billing team.
        </Text>

        <Text style={footer}>
          This is an automated message. Please do not reply to this email.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default SubscriptionInvoiceEmail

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
  color: '#333',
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
  color: '#0070f3',
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '0',
}

const invoiceBox = {
  background: '#f6f9fc',
  border: '1px solid #e6ebf1',
  borderRadius: '8px',
  padding: '24px',
  margin: '24px 0',
}

const button = {
  backgroundColor: '#0070f3',
  borderRadius: '5px',
  color: '#fff',
  display: 'inline-block',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  padding: '12px 24px',
  margin: '24px 0',
}

const footer = {
  color: '#8898aa',
  fontSize: '12px',
  lineHeight: '16px',
  marginTop: '32px',
  textAlign: 'center' as const,
}
