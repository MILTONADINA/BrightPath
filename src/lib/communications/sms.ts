/**
 * Africa's Talking SMS Integration
 * 
 * Send SMS notifications, reminders, and announcements
 */

import axios from 'axios';
import { supabase } from '@/integrations/supabase/client';

// Configuration from environment
const AT_API_KEY = import.meta.env.VITE_AFRICASTALKING_API_KEY || '';
const AT_USERNAME = import.meta.env.VITE_AFRICASTALKING_USERNAME || '';
const AT_ENVIRONMENT = import.meta.env.VITE_AFRICASTALKING_ENVIRONMENT || 'sandbox'; // sandbox | production
const AT_SENDER_ID = import.meta.env.VITE_AFRICASTALKING_SENDER_ID || 'BrightPath';

const AT_BASE_URL =
    AT_ENVIRONMENT === 'production'
        ? 'https://api.africastalking.com/version1'
        : 'https://api.sandbox.africastalking.com/version1';

export interface SendSMSRequest {
    to: string | string[]; // Phone number(s) in format +254XXXXXXXXX
    message: string;
    from?: string; // Sender ID (optional)
}

export interface SMSResponse {
    SMSMessageData: {
        Message: string;
        Recipients: Array<{
            statusCode: number;
            number: string;
            status: string;
            cost: string;
            messageId: string;
        }>;
    };
}

/**
 * Send SMS via Africa's Talking
 */
export async function sendSMS(request: SendSMSRequest): Promise<SMSResponse> {
    try {
        const recipients = Array.isArray(request.to) ? request.to : [request.to];

        const response = await axios.post(
            `${AT_BASE_URL}/messaging`,
            new URLSearchParams({
                username: AT_USERNAME,
                to: recipients.join(','),
                message: request.message,
                from: request.from || AT_SENDER_ID,
            }),
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'apiKey': AT_API_KEY,
                    'Accept': 'application/json',
                },
            }
        );

        // Log to communication logs
        await logSMSCommunication(recipients, request.message, response.data);

        return response.data;
    } catch (error) {
        console.error('[SMS] Failed to send:', error);
        throw error;
    }
}

/**
 * Send bulk SMS to multiple recipients
 */
export async function sendBulkSMS(
    recipients: string[],
    message: string
): Promise<SMSResponse> {
    // Africa's Talking supports up to 1000 recipients per request
    const BATCH_SIZE = 1000;
    const batches = [];

    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
        const batch = recipients.slice(i, i + BATCH_SIZE);
        batches.push(sendSMS({ to: batch, message }));
    }

    // Send all batches
    const results = await Promise.all(batches);

    // Combine results
    return {
        SMSMessageData: {
            Message: 'Sent',
            Recipients: results.flatMap(r => r.SMSMessageData.Recipients),
        },
    };
}

/**
 * Format phone number for Africa's Talking
 */
export function formatPhoneNumberForSMS(phone: string, countryCode: string = '254'): string {
    // Remove spaces, dashes, and parentheses
    let cleaned = phone.replace(/[\s\-()]/g, '');

    // Remove leading zeros
    if (cleaned.startsWith('0')) {
        cleaned = cleaned.substring(1);
    }

    // Add country code with +
    if (!cleaned.startsWith('+')) {
        cleaned = `+${countryCode}${cleaned}`;
    }

    return cleaned;
}

/**
 * Validate phone number
 */
export function validatePhoneNumber(phone: string): boolean {
    // Must start with + and be 10-15 digits
    const regex = /^\+[0-9]{10,15}$/;
    return regex.test(phone);
}

/**
 * Log SMS to communication_logs table
 */
async function logSMSCommunication(
    recipients: string[],
    message: string,
    response: SMSResponse
): Promise<void> {
    try {
        const logs = response.SMSMessageData.Recipients.map(recipient => ({
            channel: 'sms',
            recipient: recipient.number,
            subject: null,
            message: message,
            status: recipient.statusCode === 101 || recipient.statusCode === 102 ? 'sent' : 'failed',
            sent_at: new Date().toISOString(),
            metadata: {
                messageId: recipient.messageId,
                cost: recipient.cost,
                statusCode: recipient.statusCode,
                statusMessage: recipient.status,
            },
        }));

        await supabase.from('communication_logs').insert(logs);
    } catch (error) {
        console.error('[SMS] Failed to log communication:', error);
    }
}

/**
 * SMS Templates
 */
export const SMS_TEMPLATES = {
    FEE_REMINDER: (studentName: string, amount: number, dueDate: string) =>
        `Dear Parent/Guardian, this is a reminder that school fees of KES ${amount.toLocaleString()} for ${studentName} are due on ${dueDate}. Please make payment to avoid inconvenience. BrightPath School.`,

    PAYMENT_RECEIVED: (studentName: string, amount: number, receiptNo: string) =>
        `Payment of KES ${amount.toLocaleString()} for ${studentName} has been received. Receipt No: ${receiptNo}. Thank you. BrightPath School.`,

    ATTENDANCE_ALERT: (studentName: string, date: string) =>
        `Dear Parent/Guardian, ${studentName} was marked absent on ${date}. If this is an error, please contact the school. BrightPath School.`,

    EXAM_REMINDER: (studentName: string, subject: string, examDate: string) =>
        `Reminder: ${studentName} has a ${subject} exam on ${examDate}. Please ensure they are well prepared. BrightPath School.`,

    ANNOUNCEMENT: (title: string, message: string) =>
        `${title}: ${message}. BrightPath School.`,

    EVENT_REMINDER: (eventName: string, eventDate: string, venue: string) =>
        `Reminder: ${eventName} on ${eventDate} at ${venue}. Looking forward to seeing you there. BrightPath School.`,
};

/**
 * Send fee reminder SMS to parent
 */
export async function sendFeeReminderSMS(
    parentPhone: string,
    studentName: string,
    amount: number,
    dueDate: string
): Promise<void> {
    const message = SMS_TEMPLATES.FEE_REMINDER(studentName, amount, dueDate);
    await sendSMS({ to: parentPhone, message });
}

/**
 * Send payment confirmation SMS
 */
export async function sendPaymentConfirmationSMS(
    parentPhone: string,
    studentName: string,
    amount: number,
    receiptNo: string
): Promise<void> {
    const message = SMS_TEMPLATES.PAYMENT_RECEIVED(studentName, amount, receiptNo);
    await sendSMS({ to: parentPhone, message });
}

/**
 * Send attendance alert SMS
 */
export async function sendAttendanceAlertSMS(
    parentPhone: string,
    studentName: string,
    date: string
): Promise<void> {
    const message = SMS_TEMPLATES.ATTENDANCE_ALERT(studentName, date);
    await sendSMS({ to: parentPhone, message });
}

/**
 * Send announcement to multiple recipients
 */
export async function sendAnnouncementSMS(
    recipients: string[],
    title: string,
    messageText: string
): Promise<SMSResponse> {
    const message = SMS_TEMPLATES.ANNOUNCEMENT(title, messageText);
    return await sendBulkSMS(recipients, message);
}

/**
 * Get SMS balance (Africa's Talking)
 */
export async function getSMSBalance(): Promise<{ balance: string; currency: string }> {
    try {
        const response = await axios.get(`${AT_BASE_URL}/user`, {
            params: { username: AT_USERNAME },
            headers: {
                'apiKey': AT_API_KEY,
                'Accept': 'application/json',
            },
        });

        return {
            balance: response.data.UserData.balance,
            currency: 'KES', // Africa's Talking uses KES for Kenya
        };
    } catch (error) {
        console.error('[SMS] Failed to get balance:', error);
        throw error;
    }
}
