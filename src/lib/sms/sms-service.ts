/**
 * SMS Service Integration
 * 
 * Integrates with Africa's Talking for SMS delivery
 * Fallback to Twilio for international numbers
 */

import { supabase } from '@/integrations/supabase/client';

interface SMSConfig {
    provider: 'africas_talking' | 'twilio';
    apiKey: string;
    username?: string; // Africa's Talking
    accountSid?: string; // Twilio
    authToken?: string; // Twilio
    senderId: string;
}

interface SMSMessage {
    to: string | string[]; // Phone number(s) in international format
    message: string;
    senderId?: string;
}

interface SMSResponse {
    success: boolean;
    messageId?: string;
    cost?: string;
    balance?: string;
    error?: string;
}

export class SMSService {
    private config: SMSConfig;

    constructor(config: SMSConfig) {
        this.config = config;
    }

    /**
     * Send SMS via Africa's Talking
     */
    private async sendViaAfricasTalking(params: SMSMessage): Promise<SMSResponse> {
        const recipients = Array.isArray(params.to) ? params.to : [params.to];

        try {
            const response = await fetch('https://api.africastalking.com/version1/messaging', {
                method: 'POST',
                headers: {
                    'apiKey': this.config.apiKey,
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': 'application/json',
                },
                body: new URLSearchParams({
                    username: this.config.username!,
                    to: recipients.join(','),
                    message: params.message,
                    from: params.senderId || this.config.senderId,
                }),
            });

            const data = await response.json();

            if (data.SMSMessageData?.Recipients?.[0]?.status === 'Success') {
                return {
                    success: true,
                    messageId: data.SMSMessageData.Recipients[0].messageId,
                    cost: data.SMSMessageData.Recipients[0].cost,
                };
            } else {
                return {
                    success: false,
                    error: data.SMSMessageData?.Recipients?.[0]?.status || 'Unknown error',
                };
            }
        } catch (error) {
            console.error('Africa\'s Talking SMS error:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'SMS send failed',
            };
        }
    }

    /**
     * Send SMS via Twilio
     */
    private async sendViaTwilio(params: SMSMessage): Promise<SMSResponse> {
        const recipient = Array.isArray(params.to) ? params.to[0] : params.to;

        try {
            const auth = btoa(`${this.config.accountSid}:${this.config.authToken}`);

            const response = await fetch(
                `https://api.twilio.com/2010-04-01/Accounts/${this.config.accountSid}/Messages.json`,
                {
                    method: 'POST',
                    headers: {
                        'Authorization': `Basic ${auth}`,
                        'Content-Type': 'application/x-www-form-urlencoded',
                    },
                    body: new URLSearchParams({
                        To: recipient,
                        From: this.config.senderId,
                        Body: params.message,
                    }),
                }
            );

            const data = await response.json();

            if (response.ok) {
                return {
                    success: true,
                    messageId: data.sid,
                };
            } else {
                return {
                    success: false,
                    error: data.message || 'SMS send failed',
                };
            }
        } catch (error) {
            console.error('Twilio SMS error:', error);
            return {
                success: false,
                error: error instanceof Error ? error.message : 'SMS send failed',
            };
        }
    }

    /**
     * Send SMS (auto-selects provider)
     */
    async send(params: SMSMessage): Promise<SMSResponse> {
        // Log SMS attempt
        await this.logSMS(params, 'pending');

        let result: SMSResponse;

        if (this.config.provider === 'africas_talking') {
            result = await this.sendViaAfricasTalking(params);
        } else {
            result = await this.sendViaTwilio(params);
        }

        // Log result
        await this.logSMS(params, result.success ? 'sent' : 'failed', result);

        return result;
    }

    /**
     * Send SMS to guardian
     */
    async sendToGuardian(guardianId: string, message: string): Promise<SMSResponse> {
        const { data: guardian } = await supabase
            .from('guardians')
            .select('phone_number, sms_opt_in')
            .eq('id', guardianId)
            .single();

        if (!guardian) {
            return { success: false, error: 'Guardian not found' };
        }

        if (!guardian.sms_opt_in) {
            return { success: false, error: 'Guardian has opted out of SMS' };
        }

        if (!guardian.phone_number) {
            return { success: false, error: 'No phone number on file' };
        }

        return await this.send({
            to: guardian.phone_number,
            message,
        });
    }

    /**
     * Send bulk SMS to multiple guardians
     */
    async sendBulk(guardianIds: string[], message: string): Promise<SMSResponse[]> {
        const { data: guardians } = await supabase
            .from('guardians')
            .select('id, phone_number, sms_opt_in')
            .in('id', guardianIds);

        const validGuardians = guardians?.filter(
            g => g.sms_opt_in && g.phone_number
        ) || [];

        const phoneNumbers = validGuardians.map(g => g.phone_number);

        if (phoneNumbers.length === 0) {
            return [{ success: false, error: 'No valid recipients' }];
        }

        // Send in batches of 100 (Africa's Talking limit)
        const batchSize = 100;
        const results: SMSResponse[] = [];

        for (let i = 0; i < phoneNumbers.length; i += batchSize) {
            const batch = phoneNumbers.slice(i, i + batchSize);
            const result = await this.send({
                to: batch,
                message,
            });
            results.push(result);
        }

        return results;
    }

    /**
     * Log SMS delivery
     */
    private async logSMS(
        params: SMSMessage,
        status: 'pending' | 'sent' | 'failed',
        response?: SMSResponse
    ): Promise<void> {
        try {
            await supabase.from('communication_logs').insert({
                channel: 'sms',
                recipient: Array.isArray(params.to) ? params.to.join(',') : params.to,
                message: params.message,
                status,
                provider: this.config.provider,
                message_id: response?.messageId,
                error_message: response?.error,
                cost: response?.cost,
            });
        } catch (error) {
            console.error('Error logging SMS:', error);
        }
    }

    /**
     * Get SMS balance (Africa's Talking only)
     */
    async getBalance(): Promise<{ balance: string; currency: string } | null> {
        if (this.config.provider !== 'africas_talking') {
            return null;
        }

        try {
            const response = await fetch(
                `https://api.africastalking.com/version1/user?username=${this.config.username}`,
                {
                    headers: {
                        'apiKey': this.config.apiKey,
                        'Accept': 'application/json',
                    },
                }
            );

            const data = await response.json();

            return {
                balance: data.UserData.balance,
                currency: 'KES', // Kenya Shillings
            };
        } catch (error) {
            console.error('Error fetching balance:', error);
            return null;
        }
    }
}

// Export configured instance
export const smsService = new SMSService({
    provider: import.meta.env.VITE_SMS_PROVIDER || 'africas_talking',
    apiKey: import.meta.env.VITE_AFRICAS_TALKING_API_KEY || '',
    username: import.meta.env.VITE_AFRICAS_TALKING_USERNAME || '',
    accountSid: import.meta.env.VITE_TWILIO_ACCOUNT_SID || '',
    authToken: import.meta.env.VITE_TWILIO_AUTH_TOKEN || '',
    senderId: import.meta.env.VITE_SMS_SENDER_ID || 'BrightPath',
});

// SMS Templates
export const SMS_TEMPLATES = {
    FEE_REMINDER: (studentName: string, amount: string) =>
        `Dear Parent, this is a reminder that ${studentName}'s school fees of ${amount} is due. Please pay via M-Pesa or visit the school office. Thank you.`,

    ABSENCE_ALERT: (studentName: string, date: string) =>
        `Alert: ${studentName} was absent from school on ${date}. If this is unexpected, please contact the school immediately.`,

    EVENT_NOTIFICATION: (eventName: string, date: string) =>
        `School Event: ${eventName} on ${date}. Please ensure your child attends. For details, check the school app or call the office.`,

    EXAM_RESULTS: (studentName: string) =>
        `${studentName}'s exam results are now available. Login to the BrightPath app to view the full report card.`,

    EMERGENCY: (message: string) =>
        `URGENT: ${message}. Please contact the school immediately or check the app for updates.`,
};
