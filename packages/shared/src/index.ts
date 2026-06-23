export type HealthStatus = 'healthy' | 'unhealthy';
export type DatabaseStatus = 'healthy' | 'unavailable';

export interface HealthResponse {
  status: HealthStatus;
  database: DatabaseStatus;
}

export type LanguageLevel = 'NONE' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2' | 'NATIVE' | 'UNKNOWN';

export type LanguageRequirement = 'NOT_MENTIONED' | 'OPTIONAL' | 'PREFERRED' | 'REQUIRED';

export type EmploymentType =
  | 'FULL_TIME'
  | 'PART_TIME'
  | 'WORKING_STUDENT'
  | 'INTERNSHIP'
  | 'CONTRACT'
  | 'TEMPORARY'
  | 'UNKNOWN';

export type WorkplaceType = 'REMOTE' | 'HYBRID' | 'ONSITE' | 'UNKNOWN';

export type Seniority =
  | 'WORKING_STUDENT'
  | 'INTERN'
  | 'JUNIOR'
  | 'MID'
  | 'SENIOR'
  | 'LEAD'
  | 'MANAGER'
  | 'UNKNOWN';

export type AnalysisStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'NOT_REQUIRED';

export type JobAnalysisDisplayStatus = AnalysisStatus | 'NOT_ANALYZED';

export type MatchRecommendation =
  | 'STRONG_MATCH'
  | 'GOOD_MATCH'
  | 'PARTIAL_MATCH'
  | 'LOW_MATCH'
  | 'NOT_ANALYZED';

export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';

export type WorkAuthorization =
  | 'AUTHORIZED_GERMANY'
  | 'STUDENT_RESIDENCE'
  | 'REQUIRES_SPONSORSHIP'
  | 'NOT_SPECIFIED';

export type GermanFilterPreference = 'HIDE_INCOMPATIBLE' | 'SHOW_WITH_WARNING' | 'SHOW_ALL';

export interface ProfileSkillResponse {
  id: string;
  displayName: string;
  normalizedName: string;
  level: SkillLevel;
  yearsExperience: number | null;
  priority: number;
}

export interface CandidateProfileResponse {
  id: string;
  profileVersion: number;
  displayName: string | null;
  currentLocation: string | null;
  totalYearsExperience: number;
  germanLevel: LanguageLevel;
  englishLevel: LanguageLevel;
  workAuthorization: WorkAuthorization;
  targetRoles: string[];
  preferredEmploymentTypes: EmploymentType[];
  preferredLocations: string[];
  preferredWorkplaceTypes: WorkplaceType[];
  minimumMatchScore: number;
  germanFilterPreference: GermanFilterPreference;
  skills: ProfileSkillResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface UpsertProfileSkillRequest {
  displayName: string;
  level: SkillLevel;
  yearsExperience?: number | null;
  priority: number;
}

export interface UpsertProfileRequest {
  displayName?: string | null;
  currentLocation?: string | null;
  totalYearsExperience: number;
  germanLevel: LanguageLevel;
  englishLevel: LanguageLevel;
  workAuthorization: WorkAuthorization;
  targetRoles: string[];
  preferredEmploymentTypes: EmploymentType[];
  preferredLocations: string[];
  preferredWorkplaceTypes: WorkplaceType[];
  minimumMatchScore: number;
  germanFilterPreference: GermanFilterPreference;
  skills: UpsertProfileSkillRequest[];
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  errorCode: string;
  message: string;
  requestId: string;
  timestamp: string;
  details?: ApiErrorDetail[];
}

export interface PaginationResponse {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type JobSourceType = 'GREENHOUSE' | 'LEVER' | 'PERSONIO' | 'COMPANY_CAREER_PAGE';

export type CollectorRunStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED'
  | 'CANCELLED';

export type CollectorTriggerType = 'MANUAL' | 'SCHEDULED' | 'RETRY';

export type CollectorErrorCode =
  | 'INVALID_CONFIGURATION'
  | 'ACCESS_DENIED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'PARSE_FAILED'
  | 'SOURCE_UNAVAILABLE';

export type CollectorErrorStage =
  | 'SOURCE_CONFIGURATION'
  | 'COLLECTION'
  | 'PARSING'
  | 'NORMALIZATION'
  | 'DEDUPLICATION'
  | 'PERSISTENCE'
  | 'ANALYSIS'
  | 'MATCHING'
  | 'UNKNOWN';

export interface JobSourceResponse {
  id: string;
  name: string;
  type: JobSourceType;
  baseUrl: string | null;
  enabled: boolean;
  schedule: string | null;
  configuration: Record<string, unknown>;
  lastSuccessfulRunAt: string | null;
  activeRun: CollectorRunSummaryResponse | null;
  createdAt: string;
  updatedAt: string;
}

export interface JobSourceListResponse {
  items: JobSourceResponse[];
}

export interface UpsertJobSourceRequest {
  name: string;
  type: JobSourceType;
  baseUrl?: string | null;
  enabled?: boolean;
  schedule?: string | null;
  configuration?: Record<string, unknown>;
}

export interface UpdateJobSourceRequest {
  name?: string;
  type?: JobSourceType;
  baseUrl?: string | null;
  enabled?: boolean;
  schedule?: string | null;
  configuration?: Record<string, unknown>;
}

export interface JobSourceConfig {
  id: string;
  name: string;
  type: JobSourceType;
  baseUrl: string | null;
  configuration: Record<string, unknown>;
}

export interface CollectorLogger {
  log(message: string, context?: unknown): void;
  warn(message: string, context?: unknown): void;
  error(message: string, trace?: string, context?: unknown): void;
  debug?(message: string, context?: unknown): void;
}

export interface CollectorContext {
  collectorRunId: string;
  sourceId: string;
  logger: CollectorLogger;
  requestTimeoutMs: number;
  maxRetries: number;
  requestDelayMs: number;
  signal: AbortSignal;
}

export interface CollectorValidationResult {
  valid: boolean;
  errors: string[];
}

export interface RawJob {
  sourceId: string;
  externalJobId: string | null;
  title: string;
  companyName: string;
  locationText: string | null;
  descriptionHtml: string | null;
  descriptionText: string | null;
  salaryText: string | null;
  originalUrl: string;
  canonicalUrl: string;
  publishedAt: string | null;
  expiresAt: string | null;
  rawPayload: Record<string, unknown>;
}

export interface NormalizedJob {
  sourceId: string;
  externalJobId: string | null;
  title: string;
  normalizedTitle: string;
  companyName: string;
  normalizedCompanyName: string;
  locationText: string | null;
  normalizedLocation: string | null;
  descriptionText: string;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  originalUrl: string;
  canonicalUrl: string;
  publishedAt: string | null;
  expiresAt: string | null;
  collectedAt: string;
  contentHash: string;
  rawPayload: Record<string, unknown>;
}

export interface JobCollector {
  readonly type: JobSourceType;
  validateConfiguration(
    source: JobSourceConfig,
  ): CollectorValidationResult | Promise<CollectorValidationResult>;
  collect(source: JobSourceConfig, context: CollectorContext): Promise<RawJob[]>;
}

export class CollectorError extends Error {
  constructor(
    public readonly code: CollectorErrorCode,
    message: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'CollectorError';
  }
}

export interface CollectorRunQueuedResponse {
  runId: string;
  sourceId: string;
  triggerType: CollectorTriggerType;
  status: 'PENDING';
  retryOfRunId?: string;
  createdAt: string;
}

export interface CollectorRunSourceResponse {
  id: string;
  name: string;
  type: JobSourceType;
}

export interface CollectorRunStatisticsResponse {
  jobsDiscovered: number;
  jobsCreated: number;
  jobsUpdated: number;
  duplicatesDetected: number;
  jobsSkipped: number;
  analysisFailures: number;
}

export interface CollectorRunSummaryResponse {
  id: string;
  sourceId?: string;
  source?: CollectorRunSourceResponse;
  triggerType: CollectorTriggerType;
  status: CollectorRunStatus;
  statistics?: CollectorRunStatisticsResponse;
  retryCount?: number;
  startedAt: string | null;
  finishedAt: string | null;
  durationMs?: number | null;
  errorSummary?: string | null;
  createdAt: string;
}

export interface CollectorRunListResponse {
  items: CollectorRunSummaryResponse[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export interface CollectorRunErrorResponse {
  id: string;
  stage: CollectorErrorStage;
  errorCode: string;
  message: string;
  externalJobId: string | null;
  sourceUrl: string | null;
  retryable: boolean;
  createdAt: string;
}

export interface CollectorRunDetailResponse extends Omit<CollectorRunSummaryResponse, 'sourceId'> {
  source: CollectorRunSourceResponse;
  statistics: CollectorRunStatisticsResponse;
  retryCount: number;
  heartbeatAt: string | null;
  errorSummary: string | null;
  errors: CollectorRunErrorResponse[];
  updatedAt: string;
}

export interface JobCompanySummaryResponse {
  id: string;
  name: string;
}

export interface JobCompanyDetailResponse extends JobCompanySummaryResponse {
  websiteUrl: string | null;
}

export interface JobPreferredSourceResponse {
  sourceId: string;
  sourceName: string;
  originalUrl: string;
}

export interface JobSourceReferenceResponse extends JobPreferredSourceResponse {
  sourceType: JobSourceType;
  externalJobId: string | null;
  firstSeenAt: string;
  lastSeenAt: string;
}

export interface JobListAnalysisResponse {
  status: JobAnalysisDisplayStatus;
  germanRequirement: LanguageRequirement;
  germanLevel: LanguageLevel | null;
}

export interface JobListMatchResponse {
  overallScore: number;
  recommendation: MatchRecommendation;
  matchedSkills: string[];
  mainConcern: string | null;
  stale: boolean;
}

export interface JobListItemResponse {
  id: string;
  title: string;
  company: JobCompanySummaryResponse;
  location: string | null;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  publishedAt: string | null;
  lastCollectedAt: string;
  active: boolean;
  saved: boolean;
  hidden: boolean;
  preferredSource: JobPreferredSourceResponse | null;
  analysis: JobListAnalysisResponse | null;
  match: JobListMatchResponse | null;
}

export interface JobListResponse {
  items: JobListItemResponse[];
  pagination: PaginationResponse;
}

export interface JobDetailAnalysisResponse {
  status: JobAnalysisDisplayStatus;
  requiredSkills: string[];
  preferredSkills: string[];
  germanRequirement: LanguageRequirement;
  germanLevel: LanguageLevel | null;
  englishRequirement: LanguageRequirement;
  minimumYearsExperience: number | null;
  seniority: Seniority;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  educationRequirements: string[];
  evidence: Array<Record<string, unknown>>;
  confidence: number;
  analyzedAt: string | null;
}

export interface JobDetailMatchResponse extends Omit<JobListMatchResponse, 'mainConcern'> {
  componentScores: {
    skills: number;
    language: number;
    experience: number;
    role: number;
    employmentType: number;
    location: number;
    workAuthorization: number;
  };
  missingSkills: string[];
  strengths: string[];
  concerns: string[];
  appliedPenalties: Array<Record<string, unknown>>;
  scoringVersion: string;
  profileVersion: number;
  analysisVersion: string;
  calculatedAt: string;
}

export interface JobDetailResponse extends Omit<
  JobListItemResponse,
  'company' | 'preferredSource' | 'analysis' | 'match'
> {
  normalizedTitle: string;
  company: JobCompanyDetailResponse;
  descriptionText: string;
  salary: {
    minimum: number | null;
    maximum: number | null;
    currency: string | null;
  };
  expiresAt: string | null;
  firstCollectedAt: string;
  sourceReferences: JobSourceReferenceResponse[];
  analysis: JobDetailAnalysisResponse | null;
  match: JobDetailMatchResponse | null;
}

export interface JobSavedStateResponse {
  jobId: string;
  saved: true;
  savedAt: string;
}

export interface JobHiddenStateResponse {
  jobId: string;
  hidden: true;
  hiddenAt: string;
}

export interface DashboardSummaryResponse {
  profileConfigured: boolean;
  counts: {
    activeJobs: number;
    newJobsLast24Hours: number;
    strongMatches: number;
    savedJobs: number;
    hiddenJobs: number;
    notAnalyzedJobs: number;
  };
  latestCollectionRun: {
    id: string;
    sourceName: string;
    status: CollectorRunStatus;
    finishedAt: string | null;
    jobsCreated: number;
    jobsUpdated: number;
  } | null;
}

export * from './matching/scoring-config';
export * from './matching/scoring';
