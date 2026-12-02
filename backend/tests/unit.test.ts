import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { IngestionErrorType } from '@prisma/client';
import { CampaignValidator } from '../src/modules/campaign/CampaignValidator';
import { ExportValidator } from '../src/modules/export/ExportValidator';
import { LeadNormalizer } from '../src/modules/ingestion/LeadNormalizer';
import { PromptValidator } from '../src/modules/prompt/PromptValidator';
import { ResultsValidator } from '../src/modules/results/ResultsValidator';
import { UploadValidator } from '../src/modules/upload/UploadValidator';
import { z } from 'zod';
import { FallbackAIProviderPlugin } from '../src/plugins/ai/FallbackAIProviderPlugin';
import {
  AIResponseValidationError,
  IAIProviderPlugin,
  withAIRetry,
} from '../src/plugins/contracts/IAIProviderPlugin';
import { ValidationError } from '../src/shared/errors/AppError';

describe('Phase 7 Unit Tests: Validators, Normalizer & AI Retry', () => {
  it('CampaignValidator validates create, update, id, and list query', () => {
    const validator = new CampaignValidator();
    const created = validator.validateCreate({ name: '  Q1 SaaS  ', description: 'Notes' });
    assert.equal(created.name, 'Q1 SaaS');

    assert.throws(() => validator.validateCreate({ name: '' }), ValidationError);
    assert.throws(() => validator.validateId('not-a-uuid'), ValidationError);
    assert.throws(() => validator.validateListQuery({ pageSize: 250 }), ValidationError);
  });

  it('UploadValidator enforces extensions, content types, and file size limits', () => {
    const validator = new UploadValidator({
      maxCsvSizeBytes: 1024,
      maxPdfSizeBytes: 512,
      multipartChunkSizeBytes: 5_242_880,
      uploadConcurrency: 3,
      presignedUrlTtlSeconds: 900,
    });

    const okCsv = validator.validateInit({
      fileType: 'LEADS_CSV',
      filename: 'leads.csv',
      contentType: 'text/csv',
      sizeBytes: 500,
    });
    assert.equal(okCsv.filename, 'leads.csv');

    assert.throws(
      () =>
        validator.validateInit({
          fileType: 'LEADS_CSV',
          filename: 'leads.txt',
          contentType: 'text/csv',
          sizeBytes: 500,
        }),
      ValidationError,
    );

    assert.throws(
      () =>
        validator.validateInit({
          fileType: 'ICP_PDF',
          filename: 'icp.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
        }),
      ValidationError,
    );
  });

  it('ResultsValidator, PromptValidator, and ExportValidator enforce boundaries', () => {
    const resultsValidator = new ResultsValidator();
    const q = resultsValidator.validateQuery({});
    assert.equal(q.page, 1);
    assert.equal(q.pageSize, 50);
    assert.throws(() => resultsValidator.validateQuery({ pageSize: 101 }), ValidationError);
    assert.throws(() => resultsValidator.validateQuery({ sortBy: 'nonExistent' }), ValidationError);

    const promptValidator = new PromptValidator();
    assert.throws(() => promptValidator.validateType('INVALID'), ValidationError);
    assert.throws(() => promptValidator.validateUpdate({ content: 'short' }), ValidationError);

    const exportValidator = new ExportValidator();
    assert.equal(exportValidator.validateCreate(undefined).qualifiedOnly, true);
    assert.throws(() => exportValidator.validateExportId('bad-id'), ValidationError);
  });

  it('LeadNormalizer normalizes valid rows and flags blank/invalid emails', () => {
    const normalizer = new LeadNormalizer();

    const blank = normalizer.normalizeRow(1, { Email: '   ', Company: 'Acme' });
    assert.equal(blank.ok, false);
    if (!blank.ok) {
      assert.equal(blank.errorType, IngestionErrorType.BLANK_EMAIL);
    }

    const invalid = normalizer.normalizeRow(2, { Email: 'not-an-email', Company: 'Acme' });
    assert.equal(invalid.ok, false);
    if (!invalid.ok) {
      assert.equal(invalid.errorType, IngestionErrorType.INVALID_EMAIL);
    }

    const valid = normalizer.normalizeRow(3, {
      Email: '  Alice.Smith@Acme.COM ',
      'First Name': 'Alice',
      'Last Name': 'Smith',
      Company: 'Acme Inc.',
      'Job Title': 'VP of Engineering',
    });
    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.lead.normalizedEmail, 'alice.smith@acme.com');
      assert.equal(valid.lead.company?.normalizedName, 'acme');
    }

    const emailBusiness = normalizer.normalizeRow(4, {
      'Email Business': 'jfrankle@heritagefireequipment.com',
      'First Name': 'Jason',
      'Last Name': 'Frankle',
      Title: 'Business Owner',
      'Company Name': 'Heritage Fire Equipment',
    });
    assert.equal(emailBusiness.ok, true);
    if (emailBusiness.ok) {
      assert.equal(emailBusiness.lead.normalizedEmail, 'jfrankle@heritagefireequipment.com');
      assert.equal(emailBusiness.lead.company?.domain, 'heritagefireequipment.com');
    }
  });

  it('withAIRetry retries transient 429 errors and stops immediately on validation errors', async () => {
    let attempts = 0;
    const result = await withAIRetry(
      async () => {
        attempts += 1;
        if (attempts < 2) {
          const err = new Error('Rate limit exceeded') as Error & { status: number };
          err.status = 429;
          throw err;
        }
        return 'ok';
      },
      'test',
      3,
      10,
    );
    assert.equal(result, 'ok');
    assert.equal(attempts, 2);

    let validationAttempts = 0;
    await assert.rejects(
      () =>
        withAIRetry(
          async () => {
            validationAttempts += 1;
            throw new AIResponseValidationError('Bad schema');
          },
          'test',
          3,
          10,
        ),
      AIResponseValidationError,
    );
    assert.equal(validationAttempts, 1);
  });

  it('FallbackAIProviderPlugin fails over on 429, respects cooldown, and enforces RPM/TPM budgets', async () => {
    const schema = z.object({ ok: z.boolean(), source: z.string() });
    let nowMs = 1_000_000;
    let target1Calls = 0;
    let target2Calls = 0;

    const target1Plugin: IAIProviderPlugin = {
      getProviderName: () => 'groq',
      generateStructuredJSON: async () => {
        target1Calls += 1;
        if (target1Calls === 1) {
          const err = new Error('429 Rate limit reached, please try again in 5s') as Error & {
            status: number;
          };
          err.status = 429;
          throw err;
        }
        return schema.parse({ ok: true, source: 'target1' });
      },
    };

    const target2Plugin: IAIProviderPlugin = {
      getProviderName: () => 'gemini',
      generateStructuredJSON: async () => {
        target2Calls += 1;
        return schema.parse({ ok: true, source: 'target2' });
      },
    };

    const fallback = new FallbackAIProviderPlugin(
      [
        {
          id: 'groq:key1:model1',
          provider: 'groq',
          model: 'model1',
          plugin: target1Plugin,
          maxRequestsPerMinute: 2,
        },
        {
          id: 'gemini:key1:model2',
          provider: 'gemini',
          model: 'model2',
          plugin: target2Plugin,
        },
      ],
      { now: () => nowMs, estimatedOutputTokens: 100 },
    );

    // First call hits 429 on target1 (5s cooldown) and immediately fails over to target2
    const r1 = await fallback.generateStructuredJSON('sys', 'usr', schema);
    assert.equal(r1.source, 'target2');
    assert.equal(target1Calls, 1);
    assert.equal(target2Calls, 1);

    // 2s later: target1 is still in cooldown -> routes directly to target2 without calling target1
    nowMs += 2_000;
    const r2 = await fallback.generateStructuredJSON('sys', 'usr', schema);
    assert.equal(r2.source, 'target2');
    assert.equal(target1Calls, 1);
    assert.equal(target2Calls, 2);

    // 4s later (total 6s > 5s cooldown): target1 recovers and handles the request
    nowMs += 4_000;
    const r3 = await fallback.generateStructuredJSON('sys', 'usr', schema);
    assert.equal(r3.source, 'target1');
    assert.equal(target1Calls, 2);

    // target1 now has 2 requests in the last 60s (maxRequestsPerMinute=2), so next call shifts to target2
    nowMs += 1_000;
    const r4 = await fallback.generateStructuredJSON('sys', 'usr', schema);
    assert.equal(r4.source, 'target2');
    assert.equal(target2Calls, 3);
  });
});
