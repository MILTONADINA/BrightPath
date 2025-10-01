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
} from 'npm:@react-email/components@0.0.22';
import * as React from 'npm:react@18.3.1';

interface PrincipalTransferEmailProps {
  recipientName: string;
  schoolName: string;
  newPrincipalEmail?: string;
  isPromotion: boolean;
  dashboardUrl: string;
}

export const PrincipalTransferEmail = ({
  recipientName,
  schoolName,
  newPrincipalEmail,
  isPromotion,
  dashboardUrl,
}: PrincipalTransferEmailProps) => (
  <Html>
    <Head />
    <Preview>
      {isPromotion 
        ? `You are now Principal of ${schoolName}` 
        : 'Principal Role Transfer Notification'}
    </Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>
          {isPromotion ? '🎉 Principal Appointment' : 'Role Update Notification'}
        </Heading>
        
        <Text style={text}>Dear {recipientName},</Text>
        
        {isPromotion ? (
          <>
            <Text style={text}>
              We are pleased to inform you that you have been appointed as the new <strong>Principal</strong> of {schoolName}.
            </Text>
            <Text style={text}>
              Your account is now active with full principal privileges. You can now:
            </Text>
            <ul style={list}>
              <li>Manage all academic operations</li>
              <li>Oversee staff and departments</li>
              <li>Review and approve assessments</li>
              <li>Access comprehensive analytics</li>
              <li>Configure school settings</li>
            </ul>
            <Section style={buttonContainer}>
              <Link href={dashboardUrl} style={button}>
                Access Principal Dashboard
              </Link>
            </Section>
          </>
        ) : (
          <>
            <Text style={text}>
              This is to inform you that the Principal role for {schoolName} has been transferred to <strong>{newPrincipalEmail}</strong>.
            </Text>
            <Text style={text}>
              Your account has been updated to <strong>Admin</strong> role. You will continue to have access to most administrative functions including:
            </Text>
            <ul style={list}>
              <li>Student and enrollment management</li>
              <li>Fee and payment processing</li>
              <li>Attendance tracking</li>
              <li>Communication tools</li>
            </ul>
          </>
        )}
        
        <Hr style={hr} />
        
        <Text style={footer}>
          If you have any questions or concerns, please contact our support team.
        </Text>
        
        <Text style={footer}>
          Best regards,<br />
          SchoolHub Team
        </Text>
      </Container>
    </Body>
  </Html>
);

export default PrincipalTransferEmail;

const main = {
  backgroundColor: '#f6f9fc',
  fontFamily: '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Ubuntu,sans-serif',
};

const container = {
  backgroundColor: '#ffffff',
  margin: '0 auto',
  padding: '20px 0 48px',
  marginBottom: '64px',
};

const h1 = {
  color: '#333',
  fontSize: '24px',
  fontWeight: 'bold',
  margin: '40px 0',
  padding: '0',
  textAlign: 'center' as const,
};

const text = {
  color: '#333',
  fontSize: '16px',
  lineHeight: '26px',
  margin: '16px 0',
};

const list = {
  color: '#333',
  fontSize: '16px',
  lineHeight: '26px',
  paddingLeft: '20px',
};

const buttonContainer = {
  padding: '27px 0',
  textAlign: 'center' as const,
};

const button = {
  backgroundColor: '#007bff',
  borderRadius: '5px',
  color: '#fff',
  fontSize: '16px',
  fontWeight: 'bold',
  textDecoration: 'none',
  textAlign: 'center' as const,
  display: 'inline-block',
  padding: '12px 32px',
};

const hr = {
  borderColor: '#e6ebf1',
  margin: '20px 0',
};

const footer = {
  color: '#8898aa',
  fontSize: '14px',
  lineHeight: '24px',
  margin: '16px 0',
};
