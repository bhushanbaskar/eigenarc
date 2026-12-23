import { z } from "zod";

export const ConceptFamilyIdSchema = z.enum([
  "falsy-nullish",
  "async-execution",
  "reference-immutability",
]);

export type ConceptFamilyId = z.infer<typeof ConceptFamilyIdSchema>;

export const ChallengeRoleSchema = z.enum([
  "defective",
  "contrast",
  "transfer",
]);

export type ChallengeRole = z.infer<typeof ChallengeRoleSchema>;

export const DifficultySchema = z.enum([
  "Foundational",
  "Intermediate",
  "Applied",
]);

export type Difficulty = z.infer<typeof DifficultySchema>;

export const ReviewVerdictSchema = z.enum([
  "approve",
  "request_changes",
  "not_sure",
]);

export type ReviewVerdict = z.infer<typeof ReviewVerdictSchema>;

export const CorrectVerdictSchema = z.enum(["approve", "request_changes"]);

export type CorrectVerdict = z.infer<typeof CorrectVerdictSchema>;

export const LanguageSchema = z.enum(["typescript", "javascript"]);

export type Language = z.infer<typeof LanguageSchema>;

export const UnderstandingLevelSchema = z.enum([
  "solid",
  "partial",
  "misconception_detected",
  "insufficient_reasoning",
]);

export type UnderstandingLevel = z.infer<typeof UnderstandingLevelSchema>;

export const ConceptStateSchema = z.enum([
  "unassessed",
  "needs_practice",
  "developing",
  "demonstrated",
]);

export type ConceptState = z.infer<typeof ConceptStateSchema>;

export const MisconceptionDefinitionSchema = z.object({
  id: z.string().min(1),
  conceptId: ConceptFamilyIdSchema,
  label: z.string().min(1),
  shortDescription: z.string().min(1),
  remediationHint: z.string().min(1),
});

export type MisconceptionDefinition = z.infer<
  typeof MisconceptionDefinitionSchema
>;

export const DocReferenceSchema = z.object({
  title: z.string().min(1),
  source: z.string().min(1),
  url: z.string().url(),
  summary: z.string().min(1),
});

export type DocReference = z.infer<typeof DocReferenceSchema>;

export const PredictionOptionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  detail: z.string().min(1),
});

export type PredictionOption = z.infer<typeof PredictionOptionSchema>;

export const TestFixtureMetaSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  scenario: z.string().min(1),
  inputDisplay: z.string().min(1),
  isRegressionCase: z.boolean(),
  expectedDisplay: z.string().min(1),
  expectedSummary: z.string().min(1),
  predictionOptions: z.array(PredictionOptionSchema).min(2).max(4),
  correctPredictionOptionId: z.string().min(1),
});

export type TestFixtureMeta = z.infer<typeof TestFixtureMetaSchema>;

export const ReasoningRubricSchema = z.object({
  coreInsight: z.string().min(1),
  acceptableEvidenceSignals: z.array(z.string()).min(1),
  misconceptionSignals: z.record(z.string(), z.array(z.string())),
  commonBlindSpot: z.string().min(1),
});

export type ReasoningRubric = z.infer<typeof ReasoningRubricSchema>;

export const ChallengeSchema = z.object({
  id: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  title: z.string().min(1),
  subtitle: z.string().min(1),
  scenarioTag: z.string().min(1),
  language: LanguageSchema,
  difficulty: DifficultySchema,
  conceptId: ConceptFamilyIdSchema,
  role: ChallengeRoleSchema,
  estimatedMinutes: z.number().int().min(2).max(10),
  requirements: z.array(z.string().min(1)).min(2).max(5),
  sourceCode: z.string().min(10),
  fileName: z.string().min(1),
  correctVerdict: CorrectVerdictSchema,
  relevantLines: z.array(z.number().int().positive()).min(1),
  rubric: ReasoningRubricSchema,
  testFixtures: z.array(TestFixtureMetaSchema).min(2).max(4),
  allowedMisconceptionIds: z.array(z.string().min(1)).min(1),
  verifiedCorrectionCode: z.string().min(10).nullable(),
  correctionSummary: z.string().min(1).nullable(),
  principleTitle: z.string().min(1),
  principleSummary: z.string().min(1),
  whatHappened: z.string().min(1),
  suggestedReviewComment: z.string().min(1),
  docReference: DocReferenceSchema,
  relatedChallengeIds: z.array(z.string().min(1)),
  hintText: z.string().min(1),
});

export type Challenge = z.infer<typeof ChallengeSchema>;

export const ExecutionTraceStepSchema = z.object({
  step: z.number().int().positive(),
  label: z.string().min(1),
  detail: z.string().min(1),
  status: z.enum(["info", "pass", "fail", "warn"]),
});

export type ExecutionTraceStep = z.infer<typeof ExecutionTraceStepSchema>;

export const ExecutionResultSchema = z.object({
  challengeId: z.string(),
  fixtureId: z.string(),
  variant: z.enum(["original", "corrected"]),
  passed: z.boolean(),
  expectedDisplay: z.string(),
  actualDisplay: z.string(),
  assertionMessage: z.string(),
  trace: z.array(ExecutionTraceStepSchema).min(1),
  executedAt: z.string(),
  engineNote: z.string(),
});

export type ExecutionResult = z.infer<typeof ExecutionResultSchema>;

export const AssessmentRequestSchema = z.object({
  challengeId: z.string().min(1),
  verdict: ReviewVerdictSchema,
  selectedLines: z.array(z.number().int().positive()).max(30),
  reasoning: z.string().trim().min(1).max(1200),
  selectedFixtureId: z.string().min(1),
  predictedOptionId: z.string().min(1),
  predictionCorrect: z.boolean(),
  testResults: z
    .array(
      z.object({
        fixtureId: z.string(),
        variant: z.enum(["original", "corrected"]),
        passed: z.boolean(),
        expectedDisplay: z.string(),
        actualDisplay: z.string(),
      })
    )
    .min(1)
    .max(6),
});

export type AssessmentRequest = z.infer<typeof AssessmentRequestSchema>;

export const AssessmentOutputSchema = z.object({
  understanding: UnderstandingLevelSchema,
  supportedMisconceptionIds: z.array(z.string()),
  tentativeMisconceptionIds: z.array(z.string()).default([]),
  evidenceQuoted: z.array(z.string()).max(4),
  missingPrinciple: z.string().min(1),
  personalizedExplanation: z.string().min(1),
  suggestedReviewComment: z.string().min(1),
});

export type AssessmentOutput = z.infer<typeof AssessmentOutputSchema>;

export const AssessmentApiResponseSchema = z.object({
  source: z.enum(["ai", "fallback"]),
  fallbackReason: z
    .enum([
      "not_configured",
      "disabled",
      "timeout",
      "rate_limited",
      "provider_error",
      "invalid_output",
    ])
    .optional(),
  assessment: AssessmentOutputSchema,
  model: z.string().optional(),
  deduplicated: z.boolean().optional(),
});

export type AssessmentApiResponse = z.infer<typeof AssessmentApiResponseSchema>;

export const ReviewStageSchema = z.enum([
  "review",
  "prove",
  "understand",
  "complete",
]);

export type ReviewStage = z.infer<typeof ReviewStageSchema>;

export const AttemptRecordSchema = z.object({
  attemptId: z.string().min(1),
  challengeId: z.string().min(1),
  challengeVersion: z.string().min(1),
  conceptId: ConceptFamilyIdSchema,
  completedAt: z.string(),
  originalVerdict: ReviewVerdictSchema,
  verdictCorrect: z.boolean(),
  selectedLines: z.array(z.number().int().positive()),
  lineHitCount: z.number().int().nonnegative(),
  reasoning: z.string(),
  selectedFixtureId: z.string(),
  predictedOptionId: z.string(),
  predictionCorrect: z.boolean(),
  originalTestPassed: z.boolean(),
  usedHint: z.boolean(),
  assessmentSource: z.enum(["ai", "fallback"]),
  assessment: AssessmentOutputSchema,
  submissionKey: z.string().min(1),
});

export type AttemptRecord = z.infer<typeof AttemptRecordSchema>;

export const DraftSessionSchema = z.object({
  challengeId: z.string(),
  challengeVersion: z.string(),
  stage: ReviewStageSchema,
  selectedLines: z.array(z.number().int().positive()),
  verdict: ReviewVerdictSchema.nullable(),
  reasoning: z.string(),
  usedHint: z.boolean(),
  selectedFixtureId: z.string().nullable(),
  predictedOptionId: z.string().nullable(),
  predictionLocked: z.boolean(),
  originalTestResult: ExecutionResultSchema.nullable(),
  correctedTestResult: ExecutionResultSchema.nullable(),
  assessmentResponse: AssessmentApiResponseSchema.nullable(),
  submissionKey: z.string(),
  startedAt: z.string(),
  updatedAt: z.string(),
});

export type DraftSession = z.infer<typeof DraftSessionSchema>;

export const StorageEnvelopeSchema = z.object({
  schemaVersion: z.literal(1),
  attempts: z.array(AttemptRecordSchema),
  draftSessions: z.record(z.string(), DraftSessionSchema),
  dailyChallengeId: z.string().nullable(),
  updatedAt: z.string(),
});

export type StorageEnvelope = z.infer<typeof StorageEnvelopeSchema>;

export const ConceptProfileSchema = z.object({
  conceptId: ConceptFamilyIdSchema,
  label: z.string(),
  description: z.string(),
  state: ConceptStateSchema,
  attemptsCount: z.number().int().nonnegative(),
  distinctDemonstrations: z.number().int().nonnegative(),
  requiredDemonstrations: z.number().int().positive(),
  activeMisconceptionIds: z.array(z.string()),
  tentativeMisconceptionIds: z.array(z.string()),
  evidenceSummary: z.string(),
  lastAttemptAt: z.string().nullable(),
  reopened: z.boolean(),
});

export type ConceptProfile = z.infer<typeof ConceptProfileSchema>;

export const MisconceptionEvidenceSchema = z.object({
  misconceptionId: z.string(),
  conceptId: ConceptFamilyIdSchema,
  label: z.string(),
  shortDescription: z.string(),
  remediationHint: z.string(),
  occurrences: z.number().int().positive(),
  resolved: z.boolean(),
  quotes: z.array(
    z.object({
      challengeId: z.string(),
      challengeTitle: z.string(),
      quote: z.string(),
      date: z.string(),
    })
  ),
});

export type MisconceptionEvidence = z.infer<typeof MisconceptionEvidenceSchema>;
