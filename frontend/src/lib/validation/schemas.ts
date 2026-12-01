import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(80, 'Full name must be at most 80 characters.'),
    email: z.string().trim().email('Please enter a valid email address.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .max(128, 'Password must be at most 128 characters.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the Terms of Service and Privacy Policy.',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Key name must be at least 2 characters.')
    .max(60, 'Key name must be at most 60 characters.'),
});

export const walletAdjustmentSchema = z.object({
  amountUsd: z
    .number({ error: 'Enter a valid USD amount.' })
    .min(0.01, 'Amount must be at least $0.01.')
    .max(10000, 'Maximum amount is $10,000.00 per transaction.'),
  note: z.string().max(200, 'Note must be at most 200 characters.').optional(),
});

export const updatePlanSchema = z.object({
  priceMonthlyUsd: z.number().min(0, 'Price cannot be negative.'),
  monthlyCharLimit: z.number().int().min(100, 'Minimum 100 characters.'),
  rpmLimit: z.number().int().min(1, 'Minimum 1 RPM.'),
  maxCharsPerRequest: z.number().int().min(100, 'Minimum 100 characters.'),
  maxApiKeys: z.number().int().min(1, 'Minimum 1 API key.'),
  description: z.string().trim().min(2).max(200),
  featuresText: z.string(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type CreateApiKeyFormValues = z.infer<typeof createApiKeySchema>;
export type WalletAdjustmentFormValues = z.infer<typeof walletAdjustmentSchema>;
export type UpdatePlanFormValues = z.infer<typeof updatePlanSchema>;
