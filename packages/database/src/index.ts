import { loadDatabaseConfig } from '@job-matcher/config';
import type {
  AnalysisStatus,
  CandidateProfileResponse,
  CollectorRunDetailResponse,
  CollectorRunListResponse,
  CollectorRunQueuedResponse,
  CollectorRunStatisticsResponse,
  CollectorRunStatus,
  CollectorRunSummaryResponse,
  CollectorTriggerType,
  DashboardSummaryResponse,
  EmploymentType,
  GermanFilterPreference,
  JobDetailAnalysisResponse,
  JobDetailMatchResponse,
  JobDetailResponse,
  JobHiddenStateResponse,
  JobListAnalysisResponse,
  JobListItemResponse,
  JobListMatchResponse,
  JobListResponse,
  JobSavedStateResponse,
  JobSourceListResponse,
  JobSourceResponse,
  JobSourceType,
  LanguageLevel,
  LanguageRequirement,
  MatchCalculationResult,
  MatchRecommendation,
  MatchingJobAnalysis,
  NormalizedJob,
  ProfileSkillResponse,
  Seniority,
  SkillLevel,
  UpdateJobSourceRequest,
  UpsertProfileRequest,
  UpsertJobSourceRequest,
  WorkAuthorization,
  WorkplaceType,
} from '@job-matcher/shared';
import { SCORING_VERSION } from '@job-matcher/shared';
import pg from 'pg';

export type DatabaseStatus = 'healthy' | 'unavailable';

export interface DatabaseHealthCheck {
  status: DatabaseStatus;
}

export class DatabaseHealthService {
  private readonly pool: pg.Pool;

  constructor(databaseUrl = loadDatabaseConfig().DATABASE_URL) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async check(): Promise<DatabaseHealthCheck> {
    try {
      await this.pool.query('select 1');
      return { status: 'healthy' };
    } catch {
      return { status: 'unavailable' };
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

const PROFILE_ID = '00000000-0000-0000-0000-000000000001';

type ProfileRow = {
  id: string;
  profile_version: number;
  display_name: string | null;
  current_location: string | null;
  total_years_experience: string;
  german_level: LanguageLevel;
  english_level: LanguageLevel;
  work_authorization: WorkAuthorization;
  target_roles: string[];
  preferred_employment_types: EmploymentType[];
  preferred_locations: string[];
  preferred_workplace_types: WorkplaceType[];
  minimum_match_score: number;
  german_filter_preference: GermanFilterPreference;
  created_at: Date;
  updated_at: Date;
};

type SkillRow = {
  id: string;
  normalized_name: string;
  display_name: string;
  level: SkillLevel;
  years_experience: string | null;
  priority: number;
};

type SourceRow = {
  id: string;
  name: string;
  type: JobSourceType;
  base_url: string | null;
  enabled: boolean;
  schedule: string | null;
  configuration: Record<string, unknown>;
  last_successful_run_at: Date | null;
  created_at: Date;
  updated_at: Date;
  active_run_id: string | null;
  active_run_trigger_type: CollectorTriggerType | null;
  active_run_status: CollectorRunStatus | null;
  active_run_started_at: Date | null;
  active_run_finished_at: Date | null;
  active_run_created_at: Date | null;
};

type RunRow = {
  id: string;
  source_id: string;
  trigger_type: CollectorTriggerType;
  status: CollectorRunStatus;
  jobs_discovered: number;
  jobs_created: number;
  jobs_updated: number;
  duplicates_detected: number;
  jobs_skipped: number;
  analysis_failures: number;
  retry_count: number;
  started_at: Date | null;
  finished_at: Date | null;
  heartbeat_at: Date | null;
  error_summary: string | null;
  created_at: Date;
  updated_at: Date;
  source_name: string;
  source_type: JobSourceType;
};

type RunErrorRow = {
  id: string;
  stage: CollectorRunDetailResponse['errors'][number]['stage'];
  error_code: string;
  message: string;
  external_job_id: string | null;
  source_url: string | null;
  retryable: boolean;
  created_at: Date;
};

type ExistingJobRow = {
  id: string;
  content_hash: string;
};

type CompanyRow = {
  id: string;
};

type MatchingAnalysisRow = {
  job_id: string;
  title: string;
  normalized_title: string;
  normalized_location: string | null;
  required_skills: string[];
  preferred_skills: string[];
  german_requirement: LanguageRequirement;
  german_level: LanguageLevel | null;
  english_requirement: LanguageRequirement;
  minimum_years_experience: string | null;
  seniority: Seniority;
  employment_type: EmploymentType;
  workplace_type: WorkplaceType;
  evidence: unknown;
  analysis_schema_version: string;
};

type JobsSort =
  | 'BEST_MATCH'
  | 'NEWEST_PUBLISHED'
  | 'NEWEST_COLLECTED'
  | 'LANGUAGE_COMPATIBILITY'
  | 'COMPANY_ASC'
  | 'TITLE_ASC';

export interface ListJobsOptions {
  q?: string;
  page?: number;
  pageSize?: number;
  recommendations?: string[];
  minScore?: number;
  maxScore?: number;
  sourceIds?: string[];
  employmentTypes?: EmploymentType[];
  workplaceTypes?: WorkplaceType[];
  germanRequirements?: LanguageRequirement[];
  location?: string;
  publishedFrom?: string;
  publishedTo?: string;
  saved?: boolean;
  hidden?: boolean;
  active?: boolean;
  analysisStatuses?: AnalysisStatus[];
  sort?: JobsSort;
}

type JobListRow = {
  id: string;
  title: string;
  company_id: string;
  company_name: string;
  location_text: string | null;
  employment_type: EmploymentType;
  workplace_type: WorkplaceType;
  published_at: Date | null;
  last_collected_at: Date;
  is_active: boolean;
  saved_at: Date | null;
  hidden_at: Date | null;
  source_id: string | null;
  source_name: string | null;
  original_url: string | null;
  analysis_id: string | null;
  analysis_status: AnalysisStatus | null;
  german_requirement: LanguageRequirement | null;
  german_level: LanguageLevel | null;
  match_id: string | null;
  overall_score: number | null;
  recommendation: MatchRecommendation | null;
  matched_skills: string[] | null;
  main_concern: string | null;
  is_stale: boolean | null;
};

type JobDetailRow = JobListRow & {
  normalized_title: string;
  website_url: string | null;
  description_text: string;
  salary_min: string | null;
  salary_max: string | null;
  currency: string | null;
  expires_at: Date | null;
  first_collected_at: Date;
  required_skills: string[] | null;
  preferred_skills: string[] | null;
  english_requirement: LanguageRequirement | null;
  minimum_years_experience: string | null;
  seniority: Seniority | null;
  analysis_employment_type: EmploymentType | null;
  analysis_workplace_type: WorkplaceType | null;
  education_requirements: unknown;
  evidence: unknown;
  confidence: string | null;
  analyzed_at: Date | null;
  skill_score: number | null;
  language_score: number | null;
  experience_score: number | null;
  role_score: number | null;
  employment_type_score: number | null;
  location_score: number | null;
  work_authorization_score: number | null;
  missing_skills: string[] | null;
  strengths: string[] | null;
  concerns: string[] | null;
  applied_penalties: unknown;
  scoring_version: string | null;
  profile_version: number | null;
  analysis_version: string | null;
  calculated_at: Date | null;
};

type JobSourceReferenceRow = {
  source_id: string;
  source_name: string;
  source_type: JobSourceType;
  external_job_id: string | null;
  original_url: string;
  first_seen_at: Date;
  last_seen_at: Date;
};

export class SourceNameExistsError extends Error {
  constructor() {
    super('Source name already exists.');
  }
}

export class JobSourceNotFoundError extends Error {
  constructor() {
    super('Job source not found.');
  }
}

export class SourceDisabledError extends Error {
  constructor() {
    super('Job source is disabled.');
  }
}

export class ActiveCollectionRunExistsError extends Error {
  constructor() {
    super('An active collection run already exists for this source.');
  }
}

export class CollectorRunNotFoundError extends Error {
  constructor() {
    super('Collector run not found.');
  }
}

export class RunNotRetryableError extends Error {
  constructor() {
    super('Collector run is not retryable.');
  }
}

export class JobNotFoundError extends Error {
  constructor() {
    super('Job not found.');
  }
}

export class ProfileDatabaseService {
  private readonly pool: pg.Pool;

  constructor(databaseUrl = loadDatabaseConfig().DATABASE_URL) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async getProfile(): Promise<CandidateProfileResponse | null> {
    const client = await this.pool.connect();
    try {
      return await this.getProfileWithClient(client);
    } finally {
      client.release();
    }
  }

  async upsertProfile(input: UpsertProfileRequest): Promise<CandidateProfileResponse> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const existing = await this.getProfileWithClient(client);
      const nextVersion =
        existing && this.hasMatchingRelevantChange(existing, input)
          ? existing.profileVersion + 1
          : (existing?.profileVersion ?? 1);

      await client.query(
        `
          INSERT INTO candidate_profiles (
            id,
            profile_version,
            display_name,
            current_location,
            total_years_experience,
            german_level,
            english_level,
            work_authorization,
            target_roles,
            preferred_employment_types,
            preferred_locations,
            preferred_workplace_types,
            minimum_match_score,
            german_filter_preference
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
          ON CONFLICT (id) DO UPDATE SET
            profile_version = EXCLUDED.profile_version,
            display_name = EXCLUDED.display_name,
            current_location = EXCLUDED.current_location,
            total_years_experience = EXCLUDED.total_years_experience,
            german_level = EXCLUDED.german_level,
            english_level = EXCLUDED.english_level,
            work_authorization = EXCLUDED.work_authorization,
            target_roles = EXCLUDED.target_roles,
            preferred_employment_types = EXCLUDED.preferred_employment_types,
            preferred_locations = EXCLUDED.preferred_locations,
            preferred_workplace_types = EXCLUDED.preferred_workplace_types,
            minimum_match_score = EXCLUDED.minimum_match_score,
            german_filter_preference = EXCLUDED.german_filter_preference
        `,
        [
          PROFILE_ID,
          nextVersion,
          normalizeNullableText(input.displayName),
          normalizeNullableText(input.currentLocation),
          input.totalYearsExperience,
          input.germanLevel,
          input.englishLevel,
          input.workAuthorization,
          input.targetRoles,
          input.preferredEmploymentTypes,
          input.preferredLocations,
          input.preferredWorkplaceTypes,
          input.minimumMatchScore,
          input.germanFilterPreference,
        ],
      );

      await client.query('DELETE FROM profile_skills WHERE profile_id = $1', [PROFILE_ID]);

      for (const skill of input.skills) {
        await client.query(
          `
            INSERT INTO profile_skills (
              profile_id,
              normalized_name,
              display_name,
              level,
              years_experience,
              priority
            )
            VALUES ($1, $2, $3, $4, $5, $6)
          `,
          [
            PROFILE_ID,
            normalizeSkillName(skill.displayName),
            skill.displayName.trim(),
            skill.level,
            skill.yearsExperience ?? null,
            skill.priority,
          ],
        );
      }

      if (existing && nextVersion !== existing.profileVersion) {
        await client.query(
          `
            UPDATE job_matches
            SET is_stale = true, stale_at = COALESCE(stale_at, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP
            WHERE profile_id = $1 AND is_stale = false
          `,
          [PROFILE_ID],
        );
      }

      const profile = await this.getProfileWithClient(client);
      if (!profile) {
        throw new Error('Profile upsert did not return a profile.');
      }

      await client.query('COMMIT');
      return profile;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async resetProfile(): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `
          UPDATE job_matches
          SET profile_id = NULL,
              is_stale = true,
              stale_at = COALESCE(stale_at, CURRENT_TIMESTAMP),
              updated_at = CURRENT_TIMESTAMP
          WHERE profile_id = $1
        `,
        [PROFILE_ID],
      );
      await client.query('DELETE FROM candidate_profiles WHERE id = $1', [PROFILE_ID]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private async getProfileWithClient(
    client: pg.PoolClient,
  ): Promise<CandidateProfileResponse | null> {
    const profileResult = await client.query<ProfileRow>(
      'SELECT * FROM candidate_profiles WHERE id = $1',
      [PROFILE_ID],
    );

    if (profileResult.rowCount === 0) {
      return null;
    }

    const skillResult = await client.query<SkillRow>(
      `
        SELECT *
        FROM profile_skills
        WHERE profile_id = $1
        ORDER BY priority DESC, display_name ASC
      `,
      [PROFILE_ID],
    );

    return mapProfile(profileResult.rows[0], skillResult.rows);
  }

  private hasMatchingRelevantChange(
    existing: CandidateProfileResponse,
    next: UpsertProfileRequest,
  ): boolean {
    return (
      stableStringify(toMatchingSnapshot(existing)) !== stableStringify(toMatchingSnapshot(next))
    );
  }
}

export interface ListCollectorRunsOptions {
  sourceId?: string;
  statuses?: CollectorRunStatus[];
  triggerTypes?: CollectorTriggerType[];
  page?: number;
  pageSize?: number;
}

export interface ClaimedCollectorRun {
  id: string;
  sourceId: string;
  sourceType: JobSourceType;
  sourceName: string;
  baseUrl: string | null;
  configuration: Record<string, unknown>;
}

export interface SchedulableJobSource {
  id: string;
  schedule: string | null;
}

export class JobSourcesDatabaseService {
  private readonly pool: pg.Pool;

  constructor(databaseUrl = loadDatabaseConfig().DATABASE_URL) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async listSources(): Promise<JobSourceListResponse> {
    const result = await this.pool.query<SourceRow>(sourceSelectSql('ORDER BY js.created_at DESC'));
    return { items: result.rows.map(mapSource) };
  }

  async createSource(input: UpsertJobSourceRequest): Promise<JobSourceResponse> {
    try {
      const result = await this.pool.query<SourceRow>(
        `
          INSERT INTO job_sources (name, type, base_url, enabled, schedule, configuration)
          VALUES ($1, $2, $3, $4, $5, $6::jsonb)
          RETURNING *
        `,
        [
          input.name.trim(),
          input.type,
          normalizeNullableText(input.baseUrl),
          input.enabled ?? true,
          normalizeNullableText(input.schedule),
          JSON.stringify(input.configuration ?? {}),
        ],
      );
      return mapSourceRowWithoutActiveRun(result.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error, 'ux_job_sources_name')) {
        throw new SourceNameExistsError();
      }
      throw error;
    }
  }

  async updateSource(sourceId: string, input: UpdateJobSourceRequest): Promise<JobSourceResponse> {
    const existing = await this.getSource(sourceId);
    if (!existing) {
      throw new JobSourceNotFoundError();
    }

    try {
      const result = await this.pool.query<SourceRow>(
        `
          UPDATE job_sources
          SET name = $2,
              type = $3,
              base_url = $4,
              enabled = $5,
              schedule = $6,
              configuration = $7::jsonb,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $1
          RETURNING *
        `,
        [
          sourceId,
          input.name?.trim() ?? existing.name,
          input.type ?? existing.type,
          'baseUrl' in input ? normalizeNullableText(input.baseUrl) : existing.baseUrl,
          input.enabled ?? existing.enabled,
          'schedule' in input ? normalizeNullableText(input.schedule) : existing.schedule,
          JSON.stringify(input.configuration ?? existing.configuration),
        ],
      );
      return mapSourceRowWithoutActiveRun(result.rows[0]);
    } catch (error) {
      if (isUniqueViolation(error, 'ux_job_sources_name')) {
        throw new SourceNameExistsError();
      }
      throw error;
    }
  }

  async queueManualRun(sourceId: string): Promise<CollectorRunQueuedResponse> {
    return this.createPendingRunForSource(sourceId, 'MANUAL');
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private async getSource(sourceId: string): Promise<JobSourceResponse | null> {
    const result = await this.pool.query<SourceRow>(sourceSelectSql('WHERE js.id = $1'), [
      sourceId,
    ]);
    return result.rowCount === 0 ? null : mapSource(result.rows[0]);
  }

  private async createPendingRunForSource(
    sourceId: string,
    triggerType: CollectorTriggerType,
  ): Promise<CollectorRunQueuedResponse> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const source = await client.query<{ enabled: boolean }>(
        'SELECT enabled FROM job_sources WHERE id = $1 FOR UPDATE',
        [sourceId],
      );

      if (source.rowCount === 0) {
        throw new JobSourceNotFoundError();
      }
      if (!source.rows[0].enabled) {
        throw new SourceDisabledError();
      }

      const active = await client.query(
        "SELECT id FROM collector_runs WHERE source_id = $1 AND status IN ('PENDING', 'RUNNING') LIMIT 1",
        [sourceId],
      );
      if ((active.rowCount ?? 0) > 0) {
        throw new ActiveCollectionRunExistsError();
      }

      const run = await client.query<
        Pick<RunRow, 'id' | 'source_id' | 'trigger_type' | 'status' | 'created_at'>
      >(
        `
          INSERT INTO collector_runs (source_id, trigger_type, status)
          VALUES ($1, $2, 'PENDING')
          RETURNING id, source_id, trigger_type, status, created_at
        `,
        [sourceId, triggerType],
      );

      await client.query('COMMIT');
      return mapQueuedRun(run.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      if (isUniqueViolation(error, 'ux_collector_runs_active_source')) {
        throw new ActiveCollectionRunExistsError();
      }
      throw error;
    } finally {
      client.release();
    }
  }
}

export class CollectorRunsDatabaseService {
  private readonly pool: pg.Pool;

  constructor(databaseUrl = loadDatabaseConfig().DATABASE_URL) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async listRuns(options: ListCollectorRunsOptions = {}): Promise<CollectorRunListResponse> {
    const page = Math.max(1, options.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
    const filters: string[] = [];
    const values: unknown[] = [];

    if (options.sourceId) {
      values.push(options.sourceId);
      filters.push(`cr.source_id = $${values.length}`);
    }
    if (options.statuses && options.statuses.length > 0) {
      values.push(options.statuses);
      filters.push(`cr.status = ANY($${values.length}::"CollectorRunStatus"[])`);
    }
    if (options.triggerTypes && options.triggerTypes.length > 0) {
      values.push(options.triggerTypes);
      filters.push(`cr.trigger_type = ANY($${values.length}::"CollectorTriggerType"[])`);
    }

    const where = filters.length > 0 ? `WHERE ${filters.join(' AND ')}` : '';
    const total = await this.pool.query<{ count: string }>(
      `SELECT COUNT(*)::TEXT AS count FROM collector_runs cr ${where}`,
      values,
    );

    values.push(pageSize, (page - 1) * pageSize);
    const result = await this.pool.query<RunRow>(
      `
        ${runSelectSql()}
        ${where}
        ORDER BY cr.created_at DESC
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
      `,
      values,
    );

    const totalItems = Number(total.rows[0].count);
    return {
      items: result.rows.map(mapRunSummary),
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
      },
    };
  }

  async getRun(runId: string): Promise<CollectorRunDetailResponse> {
    const result = await this.pool.query<RunRow>(`${runSelectSql()} WHERE cr.id = $1`, [runId]);
    if (result.rowCount === 0) {
      throw new CollectorRunNotFoundError();
    }

    const errors = await this.pool.query<RunErrorRow>(
      `
        SELECT id, stage, error_code, message, external_job_id, source_url, retryable, created_at
        FROM collector_run_errors
        WHERE collector_run_id = $1
        ORDER BY created_at ASC
      `,
      [runId],
    );

    return mapRunDetail(result.rows[0], errors.rows);
  }

  async retryRun(runId: string): Promise<CollectorRunQueuedResponse> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const original = await client.query<Pick<RunRow, 'id' | 'source_id' | 'status'>>(
        'SELECT id, source_id, status FROM collector_runs WHERE id = $1 FOR UPDATE',
        [runId],
      );
      if (original.rowCount === 0) {
        throw new CollectorRunNotFoundError();
      }
      if (!['FAILED', 'PARTIAL'].includes(original.rows[0].status)) {
        throw new RunNotRetryableError();
      }

      const source = await client.query<{ enabled: boolean }>(
        'SELECT enabled FROM job_sources WHERE id = $1 FOR UPDATE',
        [original.rows[0].source_id],
      );
      if (source.rowCount === 0) {
        throw new JobSourceNotFoundError();
      }
      if (!source.rows[0].enabled) {
        throw new SourceDisabledError();
      }

      const active = await client.query(
        "SELECT id FROM collector_runs WHERE source_id = $1 AND status IN ('PENDING', 'RUNNING') LIMIT 1",
        [original.rows[0].source_id],
      );
      if ((active.rowCount ?? 0) > 0) {
        throw new ActiveCollectionRunExistsError();
      }

      const run = await client.query<
        Pick<RunRow, 'id' | 'source_id' | 'trigger_type' | 'status' | 'created_at'>
      >(
        `
          INSERT INTO collector_runs (source_id, trigger_type, status, retry_count)
          VALUES ($1, 'RETRY', 'PENDING', 1)
          RETURNING id, source_id, trigger_type, status, created_at
        `,
        [original.rows[0].source_id],
      );

      await client.query('COMMIT');
      return { ...mapQueuedRun(run.rows[0]), retryOfRunId: runId };
    } catch (error) {
      await client.query('ROLLBACK');
      if (isUniqueViolation(error, 'ux_collector_runs_active_source')) {
        throw new ActiveCollectionRunExistsError();
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async listSchedulableSources(): Promise<SchedulableJobSource[]> {
    const result = await this.pool.query<SchedulableJobSource & { schedule: string | null }>(
      `
        SELECT id, schedule
        FROM job_sources
        WHERE enabled = true
        ORDER BY created_at ASC
      `,
    );
    return result.rows;
  }

  async queueScheduledRunIfAbsent(
    sourceId: string,
    scheduledMinute: Date,
  ): Promise<CollectorRunQueuedResponse | null> {
    const minuteStart = new Date(scheduledMinute);
    minuteStart.setSeconds(0, 0);
    const minuteEnd = new Date(minuteStart.getTime() + 60_000);

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const source = await client.query<{ enabled: boolean }>(
        'SELECT enabled FROM job_sources WHERE id = $1 FOR UPDATE',
        [sourceId],
      );
      if (source.rowCount === 0 || !source.rows[0].enabled) {
        await client.query('COMMIT');
        return null;
      }

      const active = await client.query(
        "SELECT id FROM collector_runs WHERE source_id = $1 AND status IN ('PENDING', 'RUNNING') LIMIT 1",
        [sourceId],
      );
      if ((active.rowCount ?? 0) > 0) {
        await client.query('COMMIT');
        return null;
      }

      const duplicate = await client.query(
        `
          SELECT id
          FROM collector_runs
          WHERE source_id = $1
            AND trigger_type = 'SCHEDULED'
            AND created_at >= $2
            AND created_at < $3
          LIMIT 1
        `,
        [sourceId, minuteStart, minuteEnd],
      );
      if ((duplicate.rowCount ?? 0) > 0) {
        await client.query('COMMIT');
        return null;
      }

      const run = await client.query<
        Pick<RunRow, 'id' | 'source_id' | 'trigger_type' | 'status' | 'created_at'>
      >(
        `
          INSERT INTO collector_runs (source_id, trigger_type, status)
          VALUES ($1, 'SCHEDULED', 'PENDING')
          RETURNING id, source_id, trigger_type, status, created_at
        `,
        [sourceId],
      );

      await client.query('COMMIT');
      return mapQueuedRun(run.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      if (isUniqueViolation(error, 'ux_collector_runs_active_source')) {
        return null;
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async recoverAbandonedRuns(timeoutMs: number): Promise<number> {
    const threshold = new Date(Date.now() - timeoutMs);
    const message = `Run marked FAILED because worker heartbeat was stale for more than ${Math.ceil(
      timeoutMs / 60_000,
    )} minute(s).`;

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const abandoned = await client.query<{ id: string }>(
        `
          UPDATE collector_runs
          SET status = 'FAILED',
              finished_at = CURRENT_TIMESTAMP,
              error_summary = $2,
              updated_at = CURRENT_TIMESTAMP
          WHERE status = 'RUNNING'
            AND heartbeat_at < $1
          RETURNING id
        `,
        [threshold, message],
      );

      for (const row of abandoned.rows) {
        await client.query(
          `
            INSERT INTO collector_run_errors (
              collector_run_id,
              stage,
              error_code,
              message,
              retryable
            )
            VALUES ($1, 'UNKNOWN', 'RUN_ABANDONED', $2, true)
          `,
          [row.id, message],
        );
      }

      await client.query('COMMIT');
      return abandoned.rowCount ?? 0;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async claimNextPendingRun(): Promise<ClaimedCollectorRun | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const pending = await client.query<{ id: string }>(`
        SELECT id
        FROM collector_runs
        WHERE status = 'PENDING'
        ORDER BY created_at ASC
        FOR UPDATE SKIP LOCKED
        LIMIT 1
      `);

      if (pending.rowCount === 0) {
        await client.query('COMMIT');
        return null;
      }

      const claimed = await client.query<
        Pick<RunRow, 'id' | 'source_id' | 'source_name' | 'source_type'> & {
          base_url: string | null;
          configuration: Record<string, unknown>;
        }
      >(
        `
          UPDATE collector_runs cr
          SET status = 'RUNNING',
              started_at = CURRENT_TIMESTAMP,
              heartbeat_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          FROM job_sources js
          WHERE cr.id = $1 AND js.id = cr.source_id
          RETURNING cr.id,
                    cr.source_id,
                    js.name AS source_name,
                    js.type AS source_type,
                    js.base_url,
                    js.configuration
        `,
        [pending.rows[0].id],
      );

      await client.query('COMMIT');
      const row = claimed.rows[0];
      return {
        id: row.id,
        sourceId: row.source_id,
        sourceName: row.source_name,
        sourceType: row.source_type,
        baseUrl: row.base_url,
        configuration: row.configuration,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async completeRun(
    runId: string,
    status: Extract<CollectorRunStatus, 'COMPLETED' | 'PARTIAL' | 'FAILED'>,
    statistics: Partial<CollectorRunStatisticsResponse> = {},
    errorSummary: string | null = null,
  ): Promise<void> {
    await this.pool.query(
      `
        UPDATE collector_runs
        SET status = $2,
            jobs_discovered = $3,
            jobs_created = $4,
            jobs_updated = $5,
            duplicates_detected = $6,
            jobs_skipped = $7,
            analysis_failures = $8,
            error_summary = $9,
            finished_at = CURRENT_TIMESTAMP,
            heartbeat_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND status = 'RUNNING'
      `,
      [
        runId,
        status,
        statistics.jobsDiscovered ?? 0,
        statistics.jobsCreated ?? 0,
        statistics.jobsUpdated ?? 0,
        statistics.duplicatesDetected ?? 0,
        statistics.jobsSkipped ?? 0,
        statistics.analysisFailures ?? 0,
        errorSummary,
      ],
    );
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export interface PersistNormalizedJobResult {
  jobId: string;
  created: boolean;
  updated: boolean;
  duplicate: boolean;
  contentChanged: boolean;
}

export interface JobAnalysisInputRow {
  jobId: string;
  title: string;
  descriptionText: string;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
}

export interface CompleteJobAnalysisInput {
  jobId: string;
  requiredSkills: string[];
  preferredSkills: string[];
  germanRequirement: LanguageRequirement;
  germanLevel: LanguageLevel | null;
  englishRequirement: LanguageRequirement;
  minimumYearsExperience: number | null;
  seniority: Seniority;
  employmentType: EmploymentType;
  workplaceType: WorkplaceType;
  educationRequirements: unknown;
  evidence: unknown;
  confidence: number;
  analysisSchemaVersion: string;
  promptVersion: string | null;
  modelName: string | null;
  processingDurationMs: number;
}

export interface FailJobAnalysisInput {
  jobId: string;
  errorCode: string;
  errorMessage: string;
  analysisSchemaVersion: string;
  promptVersion: string | null;
  modelName: string | null;
  processingDurationMs: number;
}

export interface RecordProcessingErrorInput {
  collectorRunId: string;
  stage: CollectorRunDetailResponse['errors'][number]['stage'];
  errorCode: string;
  message: string;
  externalJobId: string | null;
  sourceUrl: string | null;
  retryable: boolean;
  details: Record<string, unknown>;
}

export interface MatchingInput {
  profile: CandidateProfileResponse;
  analysis: MatchingJobAnalysis;
}

export class JobsDatabaseService {
  private readonly pool: pg.Pool;

  constructor(databaseUrl = loadDatabaseConfig().DATABASE_URL) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async listJobs(options: ListJobsOptions = {}): Promise<JobListResponse> {
    const page = Math.max(1, options.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));
    const built = buildJobsWhere(options);
    const total = await this.pool.query<{ count: string }>(
      `${jobsBaseSelect('COUNT(DISTINCT j.id)::TEXT AS count')} ${built.where}`,
      built.values,
    );

    const values = [...built.values, pageSize, (page - 1) * pageSize];
    const result = await this.pool.query<JobListRow>(
      `
        ${jobsBaseSelect(jobListColumns())}
        ${built.where}
        ${jobsOrderBy(options.sort)}
        LIMIT $${values.length - 1}
        OFFSET $${values.length}
      `,
      values,
    );

    const totalItems = Number(total.rows[0].count);
    return {
      items: result.rows.map(mapJobListItem),
      pagination: {
        page,
        pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / pageSize),
      },
    };
  }

  async getJob(jobId: string): Promise<JobDetailResponse> {
    const result = await this.pool.query<JobDetailRow>(
      `${jobsBaseSelect(jobDetailColumns())} WHERE j.id = $1`,
      [jobId],
    );
    if (result.rowCount === 0) {
      throw new JobNotFoundError();
    }

    const references = await this.pool.query<JobSourceReferenceRow>(
      `
        SELECT
          jsr.source_id,
          js.name AS source_name,
          js.type AS source_type,
          jsr.external_job_id,
          jsr.original_url,
          jsr.first_seen_at,
          jsr.last_seen_at
        FROM job_source_references jsr
        JOIN job_sources js ON js.id = jsr.source_id
        WHERE jsr.job_id = $1
        ORDER BY jsr.last_seen_at DESC, js.name ASC
      `,
      [jobId],
    );

    return mapJobDetail(result.rows[0], references.rows);
  }

  async saveJob(jobId: string): Promise<JobSavedStateResponse> {
    const result = await this.pool.query<{ id: string; saved_at: Date }>(
      `
        UPDATE jobs
        SET saved_at = COALESCE(saved_at, CURRENT_TIMESTAMP),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, saved_at
      `,
      [jobId],
    );
    if (result.rowCount === 0) {
      throw new JobNotFoundError();
    }
    return {
      jobId: result.rows[0].id,
      saved: true,
      savedAt: result.rows[0].saved_at.toISOString(),
    };
  }

  async unsaveJob(jobId: string): Promise<void> {
    const result = await this.pool.query(
      'UPDATE jobs SET saved_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [jobId],
    );
    if (result.rowCount === 0) {
      throw new JobNotFoundError();
    }
  }

  async hideJob(jobId: string): Promise<JobHiddenStateResponse> {
    const result = await this.pool.query<{ id: string; hidden_at: Date }>(
      `
        UPDATE jobs
        SET hidden_at = COALESCE(hidden_at, CURRENT_TIMESTAMP),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING id, hidden_at
      `,
      [jobId],
    );
    if (result.rowCount === 0) {
      throw new JobNotFoundError();
    }
    return {
      jobId: result.rows[0].id,
      hidden: true,
      hiddenAt: result.rows[0].hidden_at.toISOString(),
    };
  }

  async unhideJob(jobId: string): Promise<void> {
    const result = await this.pool.query(
      'UPDATE jobs SET hidden_at = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
      [jobId],
    );
    if (result.rowCount === 0) {
      throw new JobNotFoundError();
    }
  }

  async getDashboardSummary(): Promise<DashboardSummaryResponse> {
    const result = await this.pool.query<{
      profile_configured: boolean;
      active_jobs: string;
      new_jobs_last_24_hours: string;
      strong_matches: string;
      saved_jobs: string;
      hidden_jobs: string;
      not_analyzed_jobs: string;
    }>(
      `
        SELECT
          EXISTS (SELECT 1 FROM candidate_profiles WHERE id = $1) AS profile_configured,
          COUNT(*) FILTER (WHERE j.is_active)::TEXT AS active_jobs,
          COUNT(*) FILTER (WHERE j.last_collected_at >= CURRENT_TIMESTAMP - INTERVAL '24 hours')::TEXT AS new_jobs_last_24_hours,
          COUNT(*) FILTER (
            WHERE j.is_active
              AND j.hidden_at IS NULL
              AND m.recommendation = 'STRONG_MATCH'
              AND m.is_stale = false
          )::TEXT AS strong_matches,
          COUNT(*) FILTER (WHERE j.saved_at IS NOT NULL)::TEXT AS saved_jobs,
          COUNT(*) FILTER (WHERE j.hidden_at IS NOT NULL)::TEXT AS hidden_jobs,
          COUNT(*) FILTER (
            WHERE j.is_active
              AND (a.id IS NULL OR a.status IN ('PENDING', 'FAILED'))
          )::TEXT AS not_analyzed_jobs
        FROM jobs j
        LEFT JOIN job_analyses a ON a.job_id = j.id
        LEFT JOIN LATERAL (
          SELECT recommendation, is_stale
          FROM job_matches
          WHERE job_id = j.id
          ORDER BY calculated_at DESC
          LIMIT 1
        ) m ON true
      `,
      [PROFILE_ID],
    );

    const latestRun = await this.pool.query<{
      id: string;
      source_name: string;
      status: CollectorRunStatus;
      finished_at: Date | null;
      jobs_created: number;
      jobs_updated: number;
    }>(
      `
        SELECT cr.id, js.name AS source_name, cr.status, cr.finished_at, cr.jobs_created, cr.jobs_updated
        FROM collector_runs cr
        JOIN job_sources js ON js.id = cr.source_id
        ORDER BY cr.created_at DESC
        LIMIT 1
      `,
    );

    const row = result.rows[0];
    return {
      profileConfigured: row.profile_configured,
      counts: {
        activeJobs: Number(row.active_jobs),
        newJobsLast24Hours: Number(row.new_jobs_last_24_hours),
        strongMatches: row.profile_configured ? Number(row.strong_matches) : 0,
        savedJobs: Number(row.saved_jobs),
        hiddenJobs: Number(row.hidden_jobs),
        notAnalyzedJobs: row.profile_configured
          ? Number(row.not_analyzed_jobs)
          : Number(row.active_jobs),
      },
      latestCollectionRun:
        latestRun.rowCount === 0
          ? null
          : {
              id: latestRun.rows[0].id,
              sourceName: latestRun.rows[0].source_name,
              status: latestRun.rows[0].status,
              finishedAt: latestRun.rows[0].finished_at?.toISOString() ?? null,
              jobsCreated: latestRun.rows[0].jobs_created,
              jobsUpdated: latestRun.rows[0].jobs_updated,
            },
    };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export class JobPersistenceDatabaseService {
  private readonly pool: pg.Pool;

  constructor(databaseUrl = loadDatabaseConfig().DATABASE_URL) {
    this.pool = new pg.Pool({ connectionString: databaseUrl });
  }

  async upsertCollectedJob(job: NormalizedJob): Promise<PersistNormalizedJobResult> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const existing = await this.findExistingJob(client, job);
      const companyId = await this.upsertCompany(client, job);
      let jobId = existing?.id ?? null;
      const created = jobId === null;
      const contentChanged = existing ? existing.content_hash !== job.contentHash : true;

      if (jobId) {
        await this.updateJob(client, jobId, companyId, job, contentChanged);
      } else {
        jobId = await this.createJob(client, companyId, job);
      }

      await this.upsertSourceReference(client, jobId, job);
      if (contentChanged) {
        await this.markAnalysisPending(client, jobId, job);
      }

      await client.query('COMMIT');
      return {
        jobId,
        created,
        updated: !created,
        duplicate: !created,
        contentChanged,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async recordProcessingError(input: RecordProcessingErrorInput): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO collector_run_errors (
          collector_run_id,
          stage,
          error_code,
          message,
          external_job_id,
          source_url,
          retryable,
          details
        )
        VALUES ($1, $2::"CollectorErrorStage", $3, $4, $5, $6, $7, $8::jsonb)
      `,
      [
        input.collectorRunId,
        input.stage,
        input.errorCode,
        input.message,
        input.externalJobId,
        input.sourceUrl,
        input.retryable,
        JSON.stringify(input.details),
      ],
    );
  }

  async getJobForAnalysis(jobId: string): Promise<JobAnalysisInputRow | null> {
    const result = await this.pool.query<{
      job_id: string;
      title: string;
      description_text: string;
      employment_type: EmploymentType;
      workplace_type: WorkplaceType;
    }>(
      `
        SELECT
          id AS job_id,
          title,
          description_text,
          employment_type,
          workplace_type
        FROM jobs
        WHERE id = $1
      `,
      [jobId],
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      jobId: row.job_id,
      title: row.title,
      descriptionText: row.description_text,
      employmentType: row.employment_type,
      workplaceType: row.workplace_type,
    };
  }

  async markAnalysisProcessing(jobId: string): Promise<boolean> {
    const result = await this.pool.query(
      `
        UPDATE job_analyses
        SET status = 'PROCESSING',
            error_code = NULL,
            error_message = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE job_id = $1
          AND status IN ('PENDING', 'FAILED')
      `,
      [jobId],
    );
    return (result.rowCount ?? 0) > 0;
  }

  async markAnalysisNotRequired(jobId: string): Promise<void> {
    await this.pool.query(
      `
        UPDATE job_analyses
        SET status = 'NOT_REQUIRED',
            updated_at = CURRENT_TIMESTAMP
        WHERE job_id = $1
          AND status IN ('COMPLETED', 'NOT_REQUIRED')
      `,
      [jobId],
    );
  }

  async completeJobAnalysis(input: CompleteJobAnalysisInput): Promise<void> {
    await this.pool.query(
      `
        UPDATE job_analyses
        SET status = 'COMPLETED',
            required_skills = $2::text[],
            preferred_skills = $3::text[],
            german_requirement = $4::"LanguageRequirement",
            german_level = $5::"LanguageLevel",
            english_requirement = $6::"LanguageRequirement",
            minimum_years_experience = $7,
            seniority = $8::"Seniority",
            employment_type = $9::"EmploymentType",
            workplace_type = $10::"WorkplaceType",
            education_requirements = $11::jsonb,
            evidence = $12::jsonb,
            confidence = $13,
            analysis_schema_version = $14,
            prompt_version = $15,
            model_name = $16,
            processing_duration_ms = $17,
            error_code = NULL,
            error_message = NULL,
            analyzed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE job_id = $1
      `,
      [
        input.jobId,
        input.requiredSkills,
        input.preferredSkills,
        input.germanRequirement,
        input.germanLevel,
        input.englishRequirement,
        input.minimumYearsExperience,
        input.seniority,
        input.employmentType,
        input.workplaceType,
        JSON.stringify(input.educationRequirements),
        JSON.stringify(input.evidence),
        input.confidence,
        input.analysisSchemaVersion,
        input.promptVersion,
        input.modelName,
        input.processingDurationMs,
      ],
    );
  }

  async failJobAnalysis(input: FailJobAnalysisInput): Promise<void> {
    await this.pool.query(
      `
        UPDATE job_analyses
        SET status = 'FAILED',
            confidence = 0,
            analysis_schema_version = $2,
            prompt_version = $3,
            model_name = $4,
            processing_duration_ms = $5,
            error_code = $6,
            error_message = $7,
            analyzed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE job_id = $1
      `,
      [
        input.jobId,
        input.analysisSchemaVersion,
        input.promptVersion,
        input.modelName,
        input.processingDurationMs,
        input.errorCode,
        input.errorMessage,
      ],
    );
  }

  async getMatchingInputForJob(jobId: string): Promise<MatchingInput | null> {
    const client = await this.pool.connect();
    try {
      const profileResult = await client.query<ProfileRow>(
        'SELECT * FROM candidate_profiles WHERE id = $1',
        [PROFILE_ID],
      );
      if (profileResult.rowCount === 0) {
        return null;
      }

      const skillResult = await client.query<SkillRow>(
        `
          SELECT *
          FROM profile_skills
          WHERE profile_id = $1
          ORDER BY priority DESC, display_name ASC
        `,
        [PROFILE_ID],
      );

      const analysisResult = await client.query<MatchingAnalysisRow>(
        `
          SELECT
            j.id AS job_id,
            j.title,
            j.normalized_title,
            j.normalized_location,
            ja.required_skills,
            ja.preferred_skills,
            ja.german_requirement,
            ja.german_level,
            ja.english_requirement,
            ja.minimum_years_experience,
            ja.seniority,
            ja.employment_type,
            ja.workplace_type,
            ja.evidence,
            ja.analysis_schema_version
          FROM jobs j
          JOIN job_analyses ja ON ja.job_id = j.id
          WHERE j.id = $1
            AND j.is_active = true
            AND ja.status IN ('COMPLETED', 'NOT_REQUIRED')
        `,
        [jobId],
      );
      const analysis = analysisResult.rows[0];
      if (!analysis) {
        return null;
      }

      return {
        profile: mapProfile(profileResult.rows[0], skillResult.rows),
        analysis: mapMatchingAnalysis(analysis),
      };
    } finally {
      client.release();
    }
  }

  async findNextMatchCandidateJobId(scoringVersion = SCORING_VERSION): Promise<string | null> {
    const result = await this.pool.query<{ job_id: string }>(
      `
        SELECT j.id AS job_id
        FROM jobs j
        JOIN job_analyses ja ON ja.job_id = j.id AND ja.status IN ('COMPLETED', 'NOT_REQUIRED')
        CROSS JOIN candidate_profiles p
        LEFT JOIN job_matches jm ON jm.job_id = j.id AND jm.profile_id = p.id
        WHERE j.is_active = true
          AND (
            jm.id IS NULL
            OR jm.is_stale = true
            OR jm.profile_version <> p.profile_version
            OR jm.analysis_version <> ja.analysis_schema_version
            OR jm.scoring_version <> $1
          )
        ORDER BY COALESCE(jm.stale_at, jm.updated_at, j.updated_at) ASC
        LIMIT 1
      `,
      [scoringVersion],
    );

    return result.rows[0]?.job_id ?? null;
  }

  async upsertJobMatch(match: MatchCalculationResult): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO job_matches (
          job_id,
          profile_id,
          overall_score,
          recommendation,
          skill_score,
          language_score,
          experience_score,
          role_score,
          employment_type_score,
          location_score,
          work_authorization_score,
          matched_skills,
          missing_skills,
          strengths,
          concerns,
          applied_penalties,
          scoring_version,
          profile_version,
          analysis_version,
          is_stale,
          stale_at,
          calculated_at
        )
        VALUES (
          $1,
          $2,
          $3,
          $4::"MatchRecommendation",
          $5,
          $6,
          $7,
          $8,
          $9,
          $10,
          $11,
          $12::text[],
          $13::text[],
          $14::text[],
          $15::text[],
          $16::jsonb,
          $17,
          $18,
          $19,
          false,
          NULL,
          CURRENT_TIMESTAMP
        )
        ON CONFLICT (job_id, profile_id)
        DO UPDATE SET
          overall_score = EXCLUDED.overall_score,
          recommendation = EXCLUDED.recommendation,
          skill_score = EXCLUDED.skill_score,
          language_score = EXCLUDED.language_score,
          experience_score = EXCLUDED.experience_score,
          role_score = EXCLUDED.role_score,
          employment_type_score = EXCLUDED.employment_type_score,
          location_score = EXCLUDED.location_score,
          work_authorization_score = EXCLUDED.work_authorization_score,
          matched_skills = EXCLUDED.matched_skills,
          missing_skills = EXCLUDED.missing_skills,
          strengths = EXCLUDED.strengths,
          concerns = EXCLUDED.concerns,
          applied_penalties = EXCLUDED.applied_penalties,
          scoring_version = EXCLUDED.scoring_version,
          profile_version = EXCLUDED.profile_version,
          analysis_version = EXCLUDED.analysis_version,
          is_stale = false,
          stale_at = NULL,
          calculated_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      `,
      [
        match.jobId,
        match.profileId,
        match.overallScore,
        match.recommendation,
        match.skillScore,
        match.languageScore,
        match.experienceScore,
        match.roleScore,
        match.employmentTypeScore,
        match.locationScore,
        match.workAuthorizationScore,
        match.matchedSkills,
        match.missingSkills,
        match.strengths,
        match.concerns,
        JSON.stringify(match.appliedPenalties),
        match.scoringVersion,
        match.profileVersion,
        match.analysisVersion,
      ],
    );
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private async findExistingJob(
    client: pg.PoolClient,
    job: NormalizedJob,
  ): Promise<ExistingJobRow | null> {
    if (job.externalJobId) {
      const byExternalId = await client.query<ExistingJobRow>(
        `
          SELECT j.id, j.content_hash
          FROM job_source_references jsr
          JOIN jobs j ON j.id = jsr.job_id
          WHERE jsr.source_id = $1 AND jsr.external_job_id = $2
          ORDER BY jsr.updated_at DESC
          LIMIT 1
        `,
        [job.sourceId, job.externalJobId],
      );
      if ((byExternalId.rowCount ?? 0) > 0) {
        return byExternalId.rows[0];
      }
    }

    const byCanonicalUrl = await client.query<ExistingJobRow>(
      `
        SELECT j.id, j.content_hash
        FROM job_source_references jsr
        JOIN jobs j ON j.id = jsr.job_id
        WHERE jsr.source_id = $1 AND jsr.canonical_url = $2
        LIMIT 1
      `,
      [job.sourceId, job.canonicalUrl],
    );
    if ((byCanonicalUrl.rowCount ?? 0) > 0) {
      return byCanonicalUrl.rows[0];
    }

    const byCanonicalFields = await client.query<ExistingJobRow>(
      `
        SELECT j.id, j.content_hash
        FROM jobs j
        JOIN companies c ON c.id = j.company_id
        WHERE c.normalized_name = $1
          AND j.normalized_title = $2
          AND COALESCE(j.normalized_location, '') = COALESCE($3, '')
        ORDER BY j.updated_at DESC
        LIMIT 1
      `,
      [job.normalizedCompanyName, job.normalizedTitle, job.normalizedLocation],
    );

    return (byCanonicalFields.rowCount ?? 0) > 0 ? byCanonicalFields.rows[0] : null;
  }

  private async upsertCompany(client: pg.PoolClient, job: NormalizedJob): Promise<string> {
    const result = await client.query<CompanyRow>(
      `
        INSERT INTO companies (name, normalized_name)
        VALUES ($1, $2)
        ON CONFLICT (normalized_name)
        DO UPDATE SET name = EXCLUDED.name, updated_at = CURRENT_TIMESTAMP
        RETURNING id
      `,
      [job.companyName, job.normalizedCompanyName],
    );
    return result.rows[0].id;
  }

  private async createJob(
    client: pg.PoolClient,
    companyId: string,
    job: NormalizedJob,
  ): Promise<string> {
    const result = await client.query<{ id: string }>(
      `
        INSERT INTO jobs (
          company_id,
          title,
          normalized_title,
          location_text,
          normalized_location,
          description_text,
          employment_type,
          workplace_type,
          salary_min,
          salary_max,
          currency,
          published_at,
          expires_at,
          is_active,
          content_hash,
          first_collected_at,
          last_collected_at
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6,
          $7::"EmploymentType",
          $8::"WorkplaceType",
          $9,
          $10,
          $11,
          $12,
          $13,
          true,
          $14,
          $15,
          $15
        )
        RETURNING id
      `,
      [
        companyId,
        job.title,
        job.normalizedTitle,
        job.locationText,
        job.normalizedLocation,
        job.descriptionText,
        job.employmentType,
        job.workplaceType,
        job.salaryMin,
        job.salaryMax,
        job.currency,
        job.publishedAt,
        job.expiresAt,
        job.contentHash,
        job.collectedAt,
      ],
    );
    return result.rows[0].id;
  }

  private async updateJob(
    client: pg.PoolClient,
    jobId: string,
    companyId: string,
    job: NormalizedJob,
    contentChanged: boolean,
  ): Promise<void> {
    await client.query(
      `
        UPDATE jobs
        SET company_id = $2,
            title = $3,
            normalized_title = $4,
            location_text = $5,
            normalized_location = $6,
            description_text = $7,
            employment_type = $8::"EmploymentType",
            workplace_type = $9::"WorkplaceType",
            salary_min = $10,
            salary_max = $11,
            currency = $12,
            published_at = $13,
            expires_at = $14,
            is_active = true,
            content_hash = CASE WHEN $15 THEN $16 ELSE content_hash END,
            last_collected_at = $17,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1
      `,
      [
        jobId,
        companyId,
        job.title,
        job.normalizedTitle,
        job.locationText,
        job.normalizedLocation,
        job.descriptionText,
        job.employmentType,
        job.workplaceType,
        job.salaryMin,
        job.salaryMax,
        job.currency,
        job.publishedAt,
        job.expiresAt,
        contentChanged,
        job.contentHash,
        job.collectedAt,
      ],
    );
  }

  private async upsertSourceReference(
    client: pg.PoolClient,
    jobId: string,
    job: NormalizedJob,
  ): Promise<void> {
    if (job.externalJobId) {
      const updated = await client.query(
        `
          UPDATE job_source_references
          SET job_id = $3,
              original_url = $4,
              canonical_url = $5,
              source_published_at = $6,
              source_expires_at = $7,
              last_seen_at = $8,
              updated_at = CURRENT_TIMESTAMP
          WHERE source_id = $1 AND external_job_id = $2
        `,
        [
          job.sourceId,
          job.externalJobId,
          jobId,
          job.originalUrl,
          job.canonicalUrl,
          job.publishedAt,
          job.expiresAt,
          job.collectedAt,
        ],
      );
      if ((updated.rowCount ?? 0) > 0) {
        return;
      }
    }

    await client.query(
      `
        INSERT INTO job_source_references (
          job_id,
          source_id,
          external_job_id,
          original_url,
          canonical_url,
          source_published_at,
          source_expires_at,
          first_seen_at,
          last_seen_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $8)
        ON CONFLICT (source_id, canonical_url)
        DO UPDATE SET
          job_id = EXCLUDED.job_id,
          external_job_id = COALESCE(EXCLUDED.external_job_id, job_source_references.external_job_id),
          original_url = EXCLUDED.original_url,
          source_published_at = EXCLUDED.source_published_at,
          source_expires_at = EXCLUDED.source_expires_at,
          last_seen_at = EXCLUDED.last_seen_at,
          updated_at = CURRENT_TIMESTAMP
      `,
      [
        jobId,
        job.sourceId,
        job.externalJobId,
        job.originalUrl,
        job.canonicalUrl,
        job.publishedAt,
        job.expiresAt,
        job.collectedAt,
      ],
    );
  }

  private async markAnalysisPending(
    client: pg.PoolClient,
    jobId: string,
    job: NormalizedJob,
  ): Promise<void> {
    await client.query(
      `
        INSERT INTO job_analyses (
          job_id,
          status,
          required_skills,
          preferred_skills,
          german_requirement,
          german_level,
          english_requirement,
          minimum_years_experience,
          seniority,
          employment_type,
          workplace_type,
          education_requirements,
          evidence,
          confidence,
          analysis_schema_version,
          prompt_version,
          model_name,
          processing_duration_ms,
          error_code,
          error_message,
          analyzed_at
        )
        VALUES (
          $1,
          'PENDING',
          ARRAY[]::text[],
          ARRAY[]::text[],
          'NOT_MENTIONED',
          NULL,
          'NOT_MENTIONED',
          NULL,
          'UNKNOWN',
          $2::"EmploymentType",
          $3::"WorkplaceType",
          '[]'::jsonb,
          '{}'::jsonb,
          0,
          'pending-v1',
          NULL,
          NULL,
          NULL,
          NULL,
          NULL,
          NULL
        )
        ON CONFLICT (job_id)
        DO UPDATE SET
          status = 'PENDING',
          required_skills = ARRAY[]::text[],
          preferred_skills = ARRAY[]::text[],
          german_requirement = 'NOT_MENTIONED',
          german_level = NULL,
          english_requirement = 'NOT_MENTIONED',
          minimum_years_experience = NULL,
          seniority = 'UNKNOWN',
          employment_type = EXCLUDED.employment_type,
          workplace_type = EXCLUDED.workplace_type,
          education_requirements = '[]'::jsonb,
          evidence = '{}'::jsonb,
          confidence = 0,
          analysis_schema_version = 'pending-v1',
          prompt_version = NULL,
          model_name = NULL,
          processing_duration_ms = NULL,
          error_code = NULL,
          error_message = NULL,
          analyzed_at = NULL,
          updated_at = CURRENT_TIMESTAMP
      `,
      [jobId, job.employmentType, job.workplaceType],
    );

    await client.query(
      `
        UPDATE job_matches
        SET is_stale = true,
            stale_at = COALESCE(stale_at, CURRENT_TIMESTAMP),
            updated_at = CURRENT_TIMESTAMP
        WHERE job_id = $1 AND is_stale = false
      `,
      [jobId],
    );
  }
}

export function normalizeSkillName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildJobsWhere(options: ListJobsOptions): { where: string; values: unknown[] } {
  const filters: string[] = [];
  const values: unknown[] = [];

  const active = options.active ?? true;
  values.push(active);
  filters.push(`j.is_active = $${values.length}`);

  if (options.hidden ?? false) {
    filters.push('j.hidden_at IS NOT NULL');
  } else {
    filters.push('j.hidden_at IS NULL');
  }

  filters.push('(m.id IS NULL OR m.is_stale = false)');

  if (options.q) {
    values.push(`%${options.q.trim()}%`);
    filters.push(`(
      j.title ILIKE $${values.length}
      OR c.name ILIKE $${values.length}
      OR COALESCE(j.location_text, '') ILIKE $${values.length}
      OR EXISTS (
        SELECT 1
        FROM unnest(COALESCE(a.required_skills, ARRAY[]::text[]) || COALESCE(a.preferred_skills, ARRAY[]::text[])) skill
        WHERE skill ILIKE $${values.length}
      )
    )`);
  }
  if (options.recommendations?.length) {
    values.push(options.recommendations);
    filters.push(`m.recommendation = ANY($${values.length}::"MatchRecommendation"[])`);
  }
  if (options.minScore !== undefined) {
    values.push(options.minScore);
    filters.push(`m.overall_score >= $${values.length}`);
  }
  if (options.maxScore !== undefined) {
    values.push(options.maxScore);
    filters.push(`m.overall_score <= $${values.length}`);
  }
  if (options.sourceIds?.length) {
    values.push(options.sourceIds);
    filters.push(`EXISTS (
      SELECT 1 FROM job_source_references source_filter
      WHERE source_filter.job_id = j.id AND source_filter.source_id = ANY($${values.length}::uuid[])
    )`);
  }
  if (options.employmentTypes?.length) {
    values.push(options.employmentTypes);
    filters.push(`j.employment_type = ANY($${values.length}::"EmploymentType"[])`);
  }
  if (options.workplaceTypes?.length) {
    values.push(options.workplaceTypes);
    filters.push(`j.workplace_type = ANY($${values.length}::"WorkplaceType"[])`);
  }
  if (options.germanRequirements?.length) {
    values.push(options.germanRequirements);
    filters.push(`a.german_requirement = ANY($${values.length}::"LanguageRequirement"[])`);
  }
  if (options.location) {
    values.push(`%${options.location.trim()}%`);
    filters.push(`COALESCE(j.location_text, '') ILIKE $${values.length}`);
  }
  if (options.publishedFrom) {
    values.push(options.publishedFrom);
    filters.push(`j.published_at >= $${values.length}`);
  }
  if (options.publishedTo) {
    values.push(options.publishedTo);
    filters.push(`j.published_at <= $${values.length}`);
  }
  if (options.saved !== undefined) {
    filters.push(options.saved ? 'j.saved_at IS NOT NULL' : 'j.saved_at IS NULL');
  }
  if (options.analysisStatuses?.length) {
    values.push(options.analysisStatuses);
    if (
      options.analysisStatuses.includes('PENDING') ||
      options.analysisStatuses.includes('FAILED')
    ) {
      filters.push(`(a.status = ANY($${values.length}::"AnalysisStatus"[]) OR a.id IS NULL)`);
    } else {
      filters.push(`a.status = ANY($${values.length}::"AnalysisStatus"[])`);
    }
  }

  return { where: `WHERE ${filters.join(' AND ')}`, values };
}

function jobsBaseSelect(columns: string): string {
  return `
    SELECT ${columns}
    FROM jobs j
    JOIN companies c ON c.id = j.company_id
    LEFT JOIN job_analyses a ON a.job_id = j.id
    LEFT JOIN LATERAL (
      SELECT *
      FROM job_matches
      WHERE job_id = j.id
      ORDER BY calculated_at DESC
      LIMIT 1
    ) m ON true
    LEFT JOIN LATERAL (
      SELECT jsr.source_id, js.name AS source_name, jsr.original_url
      FROM job_source_references jsr
      JOIN job_sources js ON js.id = jsr.source_id
      WHERE jsr.job_id = j.id
      ORDER BY jsr.last_seen_at DESC, js.name ASC
      LIMIT 1
    ) ps ON true
  `;
}

function jobListColumns(): string {
  return `
    j.id,
    j.title,
    c.id AS company_id,
    c.name AS company_name,
    j.location_text,
    j.employment_type,
    j.workplace_type,
    j.published_at,
    j.last_collected_at,
    j.is_active,
    j.saved_at,
    j.hidden_at,
    ps.source_id,
    ps.source_name,
    ps.original_url,
    a.id AS analysis_id,
    a.status AS analysis_status,
    a.german_requirement,
    a.german_level,
    m.id AS match_id,
    m.overall_score,
    m.recommendation,
    m.matched_skills,
    m.concerns[1] AS main_concern,
    m.is_stale
  `;
}

function jobDetailColumns(): string {
  return `
    ${jobListColumns()},
    j.normalized_title,
    c.website_url,
    j.description_text,
    j.salary_min,
    j.salary_max,
    j.currency,
    j.expires_at,
    j.first_collected_at,
    a.required_skills,
    a.preferred_skills,
    a.english_requirement,
    a.minimum_years_experience,
    a.seniority,
    a.employment_type AS analysis_employment_type,
    a.workplace_type AS analysis_workplace_type,
    a.education_requirements,
    a.evidence,
    a.confidence,
    a.analyzed_at,
    m.skill_score,
    m.language_score,
    m.experience_score,
    m.role_score,
    m.employment_type_score,
    m.location_score,
    m.work_authorization_score,
    m.missing_skills,
    m.strengths,
    m.concerns,
    m.applied_penalties,
    m.scoring_version,
    m.profile_version,
    m.analysis_version,
    m.calculated_at
  `;
}

function jobsOrderBy(sort: JobsSort = 'BEST_MATCH'): string {
  switch (sort) {
    case 'NEWEST_PUBLISHED':
      return 'ORDER BY j.published_at DESC NULLS LAST, j.last_collected_at DESC';
    case 'NEWEST_COLLECTED':
      return 'ORDER BY j.last_collected_at DESC, j.published_at DESC NULLS LAST';
    case 'LANGUAGE_COMPATIBILITY':
      return 'ORDER BY m.language_score DESC NULLS LAST, m.overall_score DESC NULLS LAST, j.published_at DESC NULLS LAST';
    case 'COMPANY_ASC':
      return 'ORDER BY c.name ASC, j.title ASC';
    case 'TITLE_ASC':
      return 'ORDER BY j.title ASC, c.name ASC';
    case 'BEST_MATCH':
    default:
      return 'ORDER BY m.overall_score DESC NULLS LAST, j.published_at DESC NULLS LAST, j.last_collected_at DESC';
  }
}

function mapJobListItem(row: JobListRow): JobListItemResponse {
  return {
    id: row.id,
    title: row.title,
    company: {
      id: row.company_id,
      name: row.company_name,
    },
    location: row.location_text,
    employmentType: row.employment_type,
    workplaceType: row.workplace_type,
    publishedAt: row.published_at?.toISOString() ?? null,
    lastCollectedAt: row.last_collected_at.toISOString(),
    active: row.is_active,
    saved: row.saved_at !== null,
    hidden: row.hidden_at !== null,
    preferredSource:
      row.source_id && row.source_name && row.original_url
        ? { sourceId: row.source_id, sourceName: row.source_name, originalUrl: row.original_url }
        : null,
    analysis: mapJobListAnalysis(row),
    match: mapJobListMatch(row),
  };
}

function mapJobListAnalysis(row: JobListRow): JobListAnalysisResponse | null {
  if (!row.analysis_id || !row.analysis_status) {
    return null;
  }
  return {
    status: row.analysis_status,
    germanRequirement: row.german_requirement ?? 'NOT_MENTIONED',
    germanLevel: row.german_level,
  };
}

function mapJobListMatch(row: JobListRow): JobListMatchResponse | null {
  if (!row.match_id || row.overall_score === null || !row.recommendation) {
    return null;
  }
  return {
    overallScore: row.overall_score,
    recommendation: row.recommendation,
    matchedSkills: row.matched_skills ?? [],
    mainConcern: row.main_concern,
    stale: row.is_stale ?? false,
  };
}

function mapJobDetail(row: JobDetailRow, references: JobSourceReferenceRow[]): JobDetailResponse {
  return {
    ...mapJobListItem(row),
    normalizedTitle: row.normalized_title,
    company: {
      id: row.company_id,
      name: row.company_name,
      websiteUrl: row.website_url,
    },
    descriptionText: row.description_text,
    salary: {
      minimum: row.salary_min === null ? null : Number(row.salary_min),
      maximum: row.salary_max === null ? null : Number(row.salary_max),
      currency: row.currency,
    },
    expiresAt: row.expires_at?.toISOString() ?? null,
    firstCollectedAt: row.first_collected_at.toISOString(),
    sourceReferences: references.map((reference) => ({
      sourceId: reference.source_id,
      sourceName: reference.source_name,
      sourceType: reference.source_type,
      externalJobId: reference.external_job_id,
      originalUrl: reference.original_url,
      firstSeenAt: reference.first_seen_at.toISOString(),
      lastSeenAt: reference.last_seen_at.toISOString(),
    })),
    analysis: mapJobDetailAnalysis(row),
    match: mapJobDetailMatch(row),
  };
}

function mapJobDetailAnalysis(row: JobDetailRow): JobDetailAnalysisResponse | null {
  if (!row.analysis_id || !row.analysis_status) {
    return null;
  }
  return {
    status: row.analysis_status,
    requiredSkills: row.required_skills ?? [],
    preferredSkills: row.preferred_skills ?? [],
    germanRequirement: row.german_requirement ?? 'NOT_MENTIONED',
    germanLevel: row.german_level,
    englishRequirement: row.english_requirement ?? 'NOT_MENTIONED',
    minimumYearsExperience:
      row.minimum_years_experience === null ? null : Number(row.minimum_years_experience),
    seniority: row.seniority ?? 'UNKNOWN',
    employmentType: row.analysis_employment_type ?? row.employment_type,
    workplaceType: row.analysis_workplace_type ?? row.workplace_type,
    educationRequirements: stringArrayFromJson(row.education_requirements),
    evidence: objectArrayFromJson(row.evidence),
    confidence: row.confidence === null ? 0 : Number(row.confidence),
    analyzedAt: row.analyzed_at?.toISOString() ?? null,
  };
}

function mapJobDetailMatch(row: JobDetailRow): JobDetailMatchResponse | null {
  const base = mapJobListMatch(row);
  if (
    !base ||
    row.profile_version === null ||
    !row.scoring_version ||
    !row.analysis_version ||
    !row.calculated_at
  ) {
    return null;
  }
  return {
    overallScore: base.overallScore,
    recommendation: base.recommendation,
    matchedSkills: base.matchedSkills,
    stale: base.stale,
    componentScores: {
      skills: row.skill_score ?? 0,
      language: row.language_score ?? 0,
      experience: row.experience_score ?? 0,
      role: row.role_score ?? 0,
      employmentType: row.employment_type_score ?? 0,
      location: row.location_score ?? 0,
      workAuthorization: row.work_authorization_score ?? 0,
    },
    missingSkills: row.missing_skills ?? [],
    strengths: row.strengths ?? [],
    concerns: row.concerns ?? [],
    appliedPenalties: objectArrayFromJson(row.applied_penalties),
    scoringVersion: row.scoring_version,
    profileVersion: row.profile_version,
    analysisVersion: row.analysis_version,
    calculatedAt: row.calculated_at.toISOString(),
  };
}

function stringArrayFromJson(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function objectArrayFromJson(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value)
    ? value.filter(
        (item): item is Record<string, unknown> => typeof item === 'object' && item !== null,
      )
    : [];
}

function normalizeNullableText(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  return trimmed.length > 0 ? trimmed : null;
}

function mapProfile(row: ProfileRow, skills: SkillRow[]): CandidateProfileResponse {
  return {
    id: row.id,
    profileVersion: row.profile_version,
    displayName: row.display_name,
    currentLocation: row.current_location,
    totalYearsExperience: Number(row.total_years_experience),
    germanLevel: row.german_level,
    englishLevel: row.english_level,
    workAuthorization: row.work_authorization,
    targetRoles: row.target_roles,
    preferredEmploymentTypes: row.preferred_employment_types,
    preferredLocations: row.preferred_locations,
    preferredWorkplaceTypes: row.preferred_workplace_types,
    minimumMatchScore: row.minimum_match_score,
    germanFilterPreference: row.german_filter_preference,
    skills: skills.map(mapSkill),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapSkill(row: SkillRow): ProfileSkillResponse {
  return {
    id: row.id,
    displayName: row.display_name,
    normalizedName: row.normalized_name,
    level: row.level,
    yearsExperience: row.years_experience === null ? null : Number(row.years_experience),
    priority: row.priority,
  };
}

function mapMatchingAnalysis(row: MatchingAnalysisRow): MatchingJobAnalysis {
  return {
    jobId: row.job_id,
    title: row.title,
    normalizedTitle: row.normalized_title,
    normalizedLocation: row.normalized_location,
    requiredSkills: row.required_skills,
    preferredSkills: row.preferred_skills,
    germanRequirement: row.german_requirement,
    germanLevel: row.german_level,
    englishRequirement: row.english_requirement,
    minimumYearsExperience:
      row.minimum_years_experience === null ? null : Number(row.minimum_years_experience),
    seniority: row.seniority,
    employmentType: row.employment_type,
    workplaceType: row.workplace_type,
    evidence: row.evidence,
    analysisVersion: row.analysis_schema_version,
  };
}

function toMatchingSnapshot(profile: CandidateProfileResponse | UpsertProfileRequest) {
  return {
    targetRoles: profile.targetRoles,
    preferredEmploymentTypes: profile.preferredEmploymentTypes,
    preferredLocations: profile.preferredLocations,
    preferredWorkplaceTypes: profile.preferredWorkplaceTypes,
    totalYearsExperience: profile.totalYearsExperience,
    germanLevel: profile.germanLevel,
    englishLevel: profile.englishLevel,
    workAuthorization: profile.workAuthorization,
    minimumMatchScore: profile.minimumMatchScore,
    germanFilterPreference: profile.germanFilterPreference,
    skills: profile.skills.map((skill) => ({
      normalizedName:
        'normalizedName' in skill ? skill.normalizedName : normalizeSkillName(skill.displayName),
      level: skill.level,
      yearsExperience: skill.yearsExperience ?? null,
      priority: skill.priority,
    })),
  };
}

function stableStringify(value: unknown): string {
  return JSON.stringify(value);
}

function sourceSelectSql(suffix: string): string {
  return `
    SELECT
      js.*,
      ar.id AS active_run_id,
      ar.trigger_type AS active_run_trigger_type,
      ar.status AS active_run_status,
      ar.started_at AS active_run_started_at,
      ar.finished_at AS active_run_finished_at,
      ar.created_at AS active_run_created_at
    FROM job_sources js
    LEFT JOIN LATERAL (
      SELECT id, trigger_type, status, started_at, finished_at, created_at
      FROM collector_runs
      WHERE source_id = js.id AND status IN ('PENDING', 'RUNNING')
      ORDER BY created_at ASC
      LIMIT 1
    ) ar ON true
    ${suffix}
  `;
}

function runSelectSql(): string {
  return `
    SELECT
      cr.*,
      js.name AS source_name,
      js.type AS source_type
    FROM collector_runs cr
    JOIN job_sources js ON js.id = cr.source_id
  `;
}

function mapSource(row: SourceRow): JobSourceResponse {
  return {
    ...mapSourceRowWithoutActiveRun(row),
    activeRun: row.active_run_id
      ? {
          id: row.active_run_id,
          sourceId: row.id,
          triggerType: row.active_run_trigger_type ?? 'MANUAL',
          status: row.active_run_status ?? 'PENDING',
          startedAt: row.active_run_started_at?.toISOString() ?? null,
          finishedAt: row.active_run_finished_at?.toISOString() ?? null,
          createdAt: (row.active_run_created_at ?? row.created_at).toISOString(),
        }
      : null,
  };
}

function mapSourceRowWithoutActiveRun(
  row: Omit<SourceRow, 'active_run_id'> & Partial<SourceRow>,
): JobSourceResponse {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    baseUrl: row.base_url,
    enabled: row.enabled,
    schedule: row.schedule,
    configuration: row.configuration,
    lastSuccessfulRunAt: row.last_successful_run_at?.toISOString() ?? null,
    activeRun: null,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapQueuedRun(
  row: Pick<RunRow, 'id' | 'source_id' | 'trigger_type' | 'status' | 'created_at'>,
): CollectorRunQueuedResponse {
  return {
    runId: row.id,
    sourceId: row.source_id,
    triggerType: row.trigger_type,
    status: 'PENDING',
    createdAt: row.created_at.toISOString(),
  };
}

function mapRunSummary(row: RunRow): CollectorRunSummaryResponse {
  return {
    id: row.id,
    source: {
      id: row.source_id,
      name: row.source_name,
      type: row.source_type,
    },
    triggerType: row.trigger_type,
    status: row.status,
    statistics: mapRunStatistics(row),
    retryCount: row.retry_count,
    startedAt: row.started_at?.toISOString() ?? null,
    finishedAt: row.finished_at?.toISOString() ?? null,
    durationMs:
      row.started_at && row.finished_at
        ? row.finished_at.getTime() - row.started_at.getTime()
        : null,
    errorSummary: row.error_summary,
    createdAt: row.created_at.toISOString(),
  };
}

function mapRunDetail(row: RunRow, errors: RunErrorRow[]): CollectorRunDetailResponse {
  return {
    ...mapRunSummary(row),
    source: {
      id: row.source_id,
      name: row.source_name,
      type: row.source_type,
    },
    statistics: mapRunStatistics(row),
    retryCount: row.retry_count,
    heartbeatAt: row.heartbeat_at?.toISOString() ?? null,
    errorSummary: row.error_summary,
    errors: errors.map((error) => ({
      id: error.id,
      stage: error.stage,
      errorCode: error.error_code,
      message: error.message,
      externalJobId: error.external_job_id,
      sourceUrl: error.source_url,
      retryable: error.retryable,
      createdAt: error.created_at.toISOString(),
    })),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapRunStatistics(row: RunRow): CollectorRunStatisticsResponse {
  return {
    jobsDiscovered: row.jobs_discovered,
    jobsCreated: row.jobs_created,
    jobsUpdated: row.jobs_updated,
    duplicatesDetected: row.duplicates_detected,
    jobsSkipped: row.jobs_skipped,
    analysisFailures: row.analysis_failures,
  };
}

function isUniqueViolation(error: unknown, constraint: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    'constraint' in error &&
    (error as { code?: string; constraint?: string }).code === '23505' &&
    (error as { code?: string; constraint?: string }).constraint === constraint
  );
}
