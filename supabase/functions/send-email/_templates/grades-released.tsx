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

interface GradesReleasedEmailProps {
  parentName: string;
  studentName: string;
  assessmentName: string;
  assessmentDate: string;
  totalMarks: string;
  schoolName: string;
  portalUrl: string;
}

export const GradesReleasedEmail = ({
  parentName,
  studentName,
  assessmentName,
  assessmentDate,
  totalMarks,
  schoolName,
  portalUrl,
}: GradesReleasedEmailProps) => (
  <Html>
    <Head />
    <Preview>Grades released for {assessmentName} - {studentName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>📊 Assessment Results Released</Heading>
        
        <Text style={text}>Dear {parentName},</Text>
        
        <Text style={text}>
          We are pleased to inform you that grades for <strong>{assessmentName}</strong> have been released for your child, <strong>{studentName}</strong>.
        </Text>
        
        <Section style={infoBox}>
          <Heading style={h3}>Assessment Details</Heading>
          <Row style={infoRow}>
            <Column style={infoLabel}>Assessment:</Column>
            <Column style={infoValue}>{assessmentName}</Column>
          </Row>
          <Row style={infoRow}>
            <Column style={infoLabel}>Date:</Column>
            <Column style={infoValue}>{assessmentDate}</Column>
          </Row>
          <Row style={infoRow}>
            <Column style={infoLabel}>Total Marks:</Column>
            <Column style={infoValue}>{totalMarks}</Column>
          </Row>
        </Section>
        
        <Section style={buttonContainer}>
          <Link href={portalUrl} style={button}>
            View Detailed Results
          </Link>
        </Section>
        
        <Text style={text}>
          Please log in to your parent portal to view the complete grade breakdown, teacher comments, and performance analysis.
        </Text>
        
        <Hr style={hr} />
        
        <Text style={footer}>
          Best regards,<br />
          {schoolName}
        </Text>
        
        <Text style={disclaimer}>
          This is an automated message. Please do not reply to this email.
        </Text>
      </Container>
    </Body>
  </Html>
);

export default GradesReleasedEmail;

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

const h1 = {
  color: '#1a1a1a',
  fontSize: '28px',
  fontWeight: 'bold',
  margin: '40px 0 20px',
  padding: '0',
  textAlign: 'center' as const,
};

const h3 = {
  color: '#1a1a1a',
  fontSize: '18px',
  fontWeight: '600',
  margin: '0 0 16px',
};

const text = {
  color: '#333',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '16px 0',
};

const infoBox = {
  backgroundColor: '#f8f9fa',
  borderRadius: '8px',
  padding: '24px',
  margin: '24px 0',
};

const infoRow = {
  marginBottom: '12px',
};

const infoLabel = {
  color: '#666',
  fontSize: '14px',
  width: '40%',
};

const infoValue = {
  color: '#1a1a1a',
  fontSize: '14px',
  fontWeight: '600',
};

const buttonContainer = {
  padding: '27px 0',
  textAlign: 'center' as const,
};

const button = {
  backgroundColor: '#0066cc',
  borderRadius: '6px',
  color: '#fff',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'inline-block',
  padding: '14px 40px',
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

const disclaimer = {
  color: '#999',
  fontSize: '12px',
  lineHeight: '20px',
  margin: '16px 0',
  textAlign: 'center' as const,
};
