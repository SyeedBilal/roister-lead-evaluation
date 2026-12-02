import { z } from 'zod';

export const companyQualificationResponseSchema = z.object({
  results: z.array(
    z.object({
      companyId: z.string().min(1),
      decision: z.enum(['QUALIFIED', 'DISQUALIFIED']),
      reason: z.string().trim().min(1),
      confidence: z.number().min(0).max(1).default(0.5),
    }),
  ),
});

export type CompanyQualificationAIResponse = z.infer<typeof companyQualificationResponseSchema>;

export const titleQualificationResponseSchema = z.object({
  results: z.array(
    z.object({
      titleId: z.string().min(1),
      decision: z.enum(['QUALIFIED', 'DISQUALIFIED']),
      reason: z.string().trim().min(1),
      confidence: z.number().min(0).max(1).default(0.5),
    }),
  ),
});

export type TitleQualificationAIResponse = z.infer<typeof titleQualificationResponseSchema>;
