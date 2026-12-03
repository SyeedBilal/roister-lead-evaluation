import { z } from 'zod';

export const companyQualificationResponseSchema = z.object({
  results: z
    .array(
      z.object({
        companyId: z.string().min(1),
        decision: z.enum(['QUALIFIED', 'DISQUALIFIED']),
        reason: z.string().trim().min(1),
        confidence: z.number().min(0).max(1).default(0.5),
      }),
    )
    .min(1, 'AI returned an empty results array'),
});

export type CompanyQualificationAIResponse = z.infer<typeof companyQualificationResponseSchema>;

export function createCompanyBatchResponseSchema(
  expectedCompanyIds: string[],
): z.ZodType<CompanyQualificationAIResponse, z.ZodTypeDef, unknown> {
  const expectedSet = new Set(expectedCompanyIds);

  return companyQualificationResponseSchema.superRefine((data, ctx) => {
    const seen = new Set<string>();
    const duplicateIds: string[] = [];
    const unexpectedIds: string[] = [];

    for (const item of data.results) {
      if (!expectedSet.has(item.companyId)) {
        unexpectedIds.push(item.companyId);
      } else if (seen.has(item.companyId)) {
        duplicateIds.push(item.companyId);
      } else {
        seen.add(item.companyId);
      }
    }

    const missingIds = expectedCompanyIds.filter((id) => !seen.has(id));

    if (duplicateIds.length > 0 || unexpectedIds.length > 0 || missingIds.length > 0) {
      const parts: string[] = [
        `expected=${expectedCompanyIds.length}`,
        `returned=${data.results.length}`,
      ];
      if (missingIds.length > 0) {
        parts.push(`missing=[${missingIds.slice(0, 10).join(',')}${missingIds.length > 10 ? ',...' : ''}]`);
      }
      if (duplicateIds.length > 0) {
        parts.push(`duplicate=[${duplicateIds.slice(0, 10).join(',')}]`);
      }
      if (unexpectedIds.length > 0) {
        parts.push(`unexpected=[${unexpectedIds.slice(0, 10).join(',')}]`);
      }

      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['results'],
        message: `Incomplete or mismatched company results (${parts.join(' ')})`,
      });
    }
  });
}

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
