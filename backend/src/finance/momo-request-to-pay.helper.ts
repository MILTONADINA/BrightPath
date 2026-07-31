import axios from 'axios';

/** Contact an MTN/Airtel-compatible request-to-pay endpoint. */
export async function raiseMomoRequestToPay(args: {
  collectionUrl: string;
  apiKey: string;
  subscriptionKey?: string;
  amount: number; // justified: validated invoice charge forwarded unchanged to the provider boundary
  phone: string;
  reference: string;
}): Promise<{ transactionId?: string; reference?: string }> {
  const res = await axios.post(
    args.collectionUrl,
    {
      amount: args.amount,
      phone: args.phone,
      externalId: args.reference,
      payerMessage: 'Fee payment',
    },
    {
      headers: {
        Authorization: `Bearer ${args.apiKey}`,
        ...(args.subscriptionKey
          ? { 'Ocp-Apim-Subscription-Key': args.subscriptionKey }
          : {}),
      },
      timeout: 15000,
    },
  );
  return res.data as { transactionId?: string; reference?: string };
}
