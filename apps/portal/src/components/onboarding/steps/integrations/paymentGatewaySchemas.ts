import { z } from "zod";

export const flutterwaveSchema = z.object({
    publicKey: z.string().min(1, "Public Key is required"),
    secretKey: z.string().min(1, "Secret Key is required"),
    encryptionKey: z.string().min(1, "Encryption Key is required"),
    environment: z.enum(["test", "live"]),
});

export const paystackSchema = z.object({
    publicKey: z.string().min(1, "Public Key is required"),
    secretKey: z.string().min(1, "Secret Key is required"),
    environment: z.enum(["test", "live"]),
});

export type FlutterwaveForm = z.infer<typeof flutterwaveSchema>;
export type PaystackForm = z.infer<typeof paystackSchema>;
