import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
  Section,
  Hr,
  Row,
  Column,
} from 'npm:@react-email/components@0.0.22';
import * as React from 'npm:react@18.3.1';

interface InvoiceOverdueEmailProps {
  parentName: string;
  studentName: string;
  invoiceNumber: string;
  daysOverdue: string;
  balance: string;
  dueDate: string;
  schoolName: string;
  paymentUrl: string;
}

export const InvoiceOverdueEmail = ({
  parentName,
  studentName,
  invoiceNumber,
  daysOverdue,
  balance,
  dueDate,
  schoolName,
  paymentUrl,
}: InvoiceOverdueEmailProps) => (
  <Html>
    <Head />
    <Preview>Payment Reminder - Invoice {invoiceNumber}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={warningBanner}>
          <Text style={warningText}>⚠️ Payment Reminder</Text>
        </Section>
        
        <Heading style={h1}>Outstanding Payment Notice</Heading>
        
        <Text style={text}>Dear {parentName},</Text>
        
        <Text style={text}>
          This is a friendly reminder that Invoice <strong>#{invoiceNumber}</strong> for <strong>{studentName}</strong> is overdue by <strong>{daysOverdue} days</strong>.
        </Text>
        
        <Section style={invoiceBox}>
          <Heading style={h3}>Invoice Summary</Heading>
          <Row style={summaryRow}>
            <Column style={summaryLabel}>Student:</Column>
            <Column style={summaryValue}>{studentName}</Column>
          </Row>
          <Row style={summaryRow}>
            <Column style={summaryLabel}>Invoice Number:</Column>
            <Column style={summaryValue}>#{invoiceNumber}</Column>
          </Row>
          <Row style={summaryRow}>
            <Column style={summaryLabel}>Due Date:</Column>
            <Column style={summaryValue}>{dueDate}</Column>
          </Row>
          <Row style={summaryRow}>
            <Column style={summaryLabel}>Days Overdue:</Column>
            <Column style={summaryValueHighlight}>{daysOverdue} days</Column>
          </Row>
          <Hr style={innerHr} />
          <Row style={totalRow}>
            <Column style={totalLabel}>Outstanding Balance:</Column>
            <Column style={totalValue}>KES {balance}</Column>
          </Row>
        </Section>
        
        <Text style={text}>
          Please settle this invoice at your earliest convenience to avoid any interruption to your child's education.
        </Text>
        
        <Section style={buttonContainer}>
          <Link href={paymentUrl} style={button}>
            Pay Now via M-Pesa
          </Link>
        </Section>
        
        <Section style={paymentMethods}>
          <Heading style={h4}>Payment Options:</Heading>
          <ul style={list}>
            <li>M-Pesa: Pay online via STK Push</li>
            <li>Bank Transfer: Contact the school office for details</li>
            <li>Cash: Visit the school bursar's office</li>
          </ul>
        </Section>
        
        <Hr style={hr} />
        
        <Text style={footer}>
          If you have already made this payment, please disregard this notice. For any inquiries, please contact the school office.
        </Text>
        
        <Text style={footer}>
          Best regards,<br />
          {schoolName} Finance Department
        </Text>
      </Container>
    </Body>
  </Html>
);

export default InvoiceOverdueEmail;

const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
};

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  marginBottom: '64px',
  maxWidth: '600px',
};

const warningBanner = {
  backgroundColor: '#fff3cd',
  borderLeft: '4px solid #ffc107',
  padding: '16px',
  marginBottom: '24px',
};

const warningText = {
  color: '#856404',
  fontSize: '16px',
  fontWeight: 'bold',
  margin: '0',
};

const h1 = {
  color: '#1a1a1a',
  fontSize: '28px',
  fontWeight: 'bold',
  margin: '20px 0',
  padding: '0',
  textAlign: 'center' as const,
};

const h3 = {
  color: '#1a1a1a',
  fontSize: '18px',
  fontWeight: '600',
  margin: '0 0 16px',
};

const h4 = {
  color: '#1a1a1a',
  fontSize: '16px',
  fontWeight: '600',
  margin: '16px 0 8px',
};

const text = {
  color: '#333',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '16px 0',
};

const invoiceBox = {
  backgroundColor: '#fff5f5',
  border: '2px solid #feb2b2',
  borderRadius: '8px',
  padding: '24px',
  margin: '24px 0',
};

const summaryRow = {
  marginBottom: '10px',
};

const summaryLabel = {
  color: '#666',
  fontSize: '14px',
  width: '45%',
};

const summaryValue = {
  color: '#1a1a1a',
  fontSize: '14px',
  fontWeight: '500',
};

const summaryValueHighlight = {
  color: '#dc3545',
  fontSize: '14px',
  fontWeight: '700',
};

const innerHr = {
  borderColor: '#feb2b2',
  margin: '16px 0',
};

const totalRow = {
  marginTop: '12px',
};

const totalLabel = {
  color: '#1a1a1a',
  fontSize: '18px',
  fontWeight: '600',
};

const totalValue = {
  color: '#dc3545',
  fontSize: '24px',
  fontWeight: 'bold',
  textAlign: 'right' as const,
};

const buttonContainer = {
  padding: '27px 0',
  textAlign: 'center' as const,
};

const button = {
  backgroundColor: '#28a745',
  borderRadius: '6px',
  color: '#fff',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'inline-block',
  padding: '14px 40px',
};

const paymentMethods = {
  backgroundColor: '#f8f9fa',
  borderRadius: '8px',
  padding: '20px',
  margin: '24px 0',
};

const list = {
  color: '#333',
  fontSize: '14px',
  lineHeight: '24px',
  paddingLeft: '20px',
  margin: '8px 0',
};

const hr = {
  borderColor: '#e6ebf1',
  margin: '32px 0',
};

const footer = {
  color: '#666',
  fontSize: '14px',
  lineHeight: '24px',
  margin: '16px 0',
};
