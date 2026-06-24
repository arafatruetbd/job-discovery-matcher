'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  ApiRequestError,
  fetchJob,
  getApiErrorMessage,
  hideJob,
  saveJob,
  unhideJob,
  unsaveJob,
} from '../../../lib/jobs-api';
import { AppShell } from '../../../components/AppShell';
import { PageContainer } from '../../../components/PageContainer';
import { PageHeader } from '../../../components/PageHeader';
import { Card } from '../../../components/Card';
import { LoadingSkeleton } from '../../../components/LoadingSkeleton';

type TabType = 'overview' | 'requirements' | 'skills' | 'language' | 'company' | 'description';

export function JobDetailPageClient({ jobId }: { jobId: string }) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const returnTo = searchParams.get('returnTo') ?? '/jobs';

  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handler = () => setShowMoreMenu(false);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [showMoreMenu]);

  const jobQuery = useQuery({
    queryKey: ['job', jobId],
    queryFn: () => fetchJob(jobId),
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      if (jobQuery.data?.saved) {
        await unsaveJob(jobId);
      } else {
        await saveJob(jobId);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error, 'Job save state could not be updated.')),
  });

  const hideMutation = useMutation({
    mutationFn: async () => {
      setActionError(null);
      if (jobQuery.data?.hidden) {
        await unhideJob(jobId);
      } else {
        await hideJob(jobId);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
    onError: (error) => setActionError(getApiErrorMessage(error, 'Job hidden state could not be updated.')),
  });

  const job = jobQuery.data;

  const scoresBreakdown = useMemo(() => {
    if (!job?.match) return null;
    const scores = job.match.componentScores;

    const components = [
      { key: 'skills', label: 'Skills', score: scores.skills, weight: 35 },
      { key: 'language', label: 'Languages', score: scores.language, weight: 25 },
      { key: 'experience', label: 'Experience', score: scores.experience, weight: 15 },
      { key: 'role', label: 'Role Fit', score: scores.role, weight: 10 },
      { key: 'employmentType', label: 'Employment Type', score: scores.employmentType, weight: 5 },
      { key: 'location', label: 'Location & Workplace', score: scores.location, weight: 7 },
      { key: 'workAuthorization', label: 'Work Authorization', score: scores.workAuthorization, weight: 3 },
    ];

    return components.map((c) => ({
      ...c,
      weightedValue: Math.round((c.score * c.weight) / 100),
    }));
  }, [job]);

  if (jobQuery.isLoading) {
    return (
      <AppShell>
        <PageContainer>
          <LoadingSkeleton type="details" />
        </PageContainer>
      </AppShell>
    );
  }

  if (jobQuery.isError || !job) {
    const isNotFound =
      jobQuery.error instanceof ApiRequestError &&
      jobQuery.error.response.errorCode === 'JOB_NOT_FOUND';
    return (
      <AppShell>
        <PageContainer>
          <div style={{ marginBottom: '16px' }}>
            <Link href={returnTo} className="secondary-button" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              &larr; Back to jobs
            </Link>
          </div>
          <div className="inline-alert danger" role="alert">
            {isNotFound
              ? 'The requested job could not be found. It may have expired or been removed.'
              : getApiErrorMessage(jobQuery.error, 'Job could not be loaded.')}
          </div>
        </PageContainer>
      </AppShell>
    );
  }

  const originalUrl = job.sourceReferences[0]?.originalUrl;
  const matchRec = job.match?.recommendation ?? 'NOT_ANALYZED';

  let recDescription = 'Job analysis is pending.';
  if (matchRec === 'STRONG_MATCH') {
    recDescription = 'Strong Match - This is a great opportunity for you.';
  } else if (matchRec === 'GOOD_MATCH') {
    recDescription = 'Good Match - This is a solid opportunity for you.';
  } else if (matchRec === 'PARTIAL_MATCH') {
    recDescription = 'Partial Match - Some requirements do not match your profile.';
  } else if (matchRec === 'LOW_MATCH') {
    recDescription = 'Low Match - This job has low compatibility with your profile.';
  }

  return (
    <AppShell>
      <PageContainer>
        {/* Back navigation toolbar bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Link href={returnTo} className="secondary-button" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            &larr; Back to jobs
          </Link>
        </div>

        <PageHeader
          title={job.title}
          description={`${job.company.name} • ${job.location ?? 'Remote'} • ${formatEnum(job.workplaceType)}`}
          action={
            <div style={{ display: 'flex', gap: '12px' }}>
              {originalUrl && (
                <a
                  className="primary-button"
                  href={originalUrl}
                  target="_blank"
                  rel="noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
                >
                  Open Original Job
                </a>
              )}
              <button
                className={`secondary-button ${job.saved ? 'saved' : ''}`}
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <svg viewBox="0 0 24 24" style={{ width: '16px', height: '16px', fill: job.saved ? 'currentColor' : 'none' }} stroke="currentColor" strokeWidth="2.5">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
                <span>{job.saved ? 'Saved' : 'Save'}</span>
              </button>

              <div className="job-detail-row-menu-wrapper" style={{ position: 'relative' }}>
                <button
                  className="secondary-button"
                  type="button"
                  aria-label="More options"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowMoreMenu((prev) => !prev);
                  }}
                  style={{ padding: '10px' }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="12" cy="5" r="1" />
                    <circle cx="12" cy="12" r="1" />
                    <circle cx="12" cy="19" r="1" />
                  </svg>
                </button>

                {showMoreMenu && (
                  <div className="job-row-dropdown-menu" style={{ right: 0, top: '48px', position: 'absolute', zIndex: 10 }}>
                    <button
                      type="button"
                      disabled={hideMutation.isPending}
                      onClick={() => hideMutation.mutate()}
                    >
                      {job.hidden ? 'Unhide Job' : 'Hide Job'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          }
        />

        {actionError && (
          <div className="inline-alert danger" role="alert" style={{ marginBottom: '20px' }}>
            {actionError}
          </div>
        )}

        {/* Details Card and Tabs */}
        <Card>
          <nav className="profile-tabs" aria-label="Job detail section tabs" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', display: 'flex', gap: '16px' }}>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
              onClick={() => setActiveTab('overview')}
            >
              Match Overview
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'requirements' ? 'active' : ''}`}
              onClick={() => setActiveTab('requirements')}
            >
              Requirements
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'skills' ? 'active' : ''}`}
              onClick={() => setActiveTab('skills')}
            >
              Skills Match
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'language' ? 'active' : ''}`}
              onClick={() => setActiveTab('language')}
            >
              Language
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'company' ? 'active' : ''}`}
              onClick={() => setActiveTab('company')}
            >
              Company & Sources
            </button>
            <button
              type="button"
              className={`profile-tab-btn ${activeTab === 'description' ? 'active' : ''}`}
              onClick={() => setActiveTab('description')}
            >
              Description
            </button>
          </nav>

          <div className="job-detail-content-panel" style={{ minHeight: '350px', marginTop: '12px' }}>
            {activeTab === 'overview' && (
              <>
                {!job.match ? (
                  <div style={{ padding: '32px', textAlign: 'center', color: '#64748b' }}>
                    This job has not been analyzed against your profile yet.
                  </div>
                ) : (
                  <div className="job-detail-grid-overview" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
                    {/* Score Breakdown */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: 750, color: '#0f172a', margin: 0 }}>Score Breakdown</h3>
                      <div className="score-breakdown-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {scoresBreakdown?.map((row) => (
                          <div className="score-breakdown-row" key={row.key} style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '13px' }}>
                            <span className="score-breakdown-label" style={{ width: '130px', fontWeight: 600, color: '#475569' }}>{row.label}</span>
                            <div className="score-breakdown-meter-wrapper" style={{ flexGrow: 1, height: '6px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                              <div
                                className="score-breakdown-meter-fill"
                                style={{ height: '100%', background: '#2563eb', width: `${row.score}%` }}
                              />
                            </div>
                            <span className="score-breakdown-value" style={{ width: '45px', textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>
                              {row.weightedValue} / {row.weight}
                            </span>
                          </div>
                        ))}

                        <div className="score-breakdown-total" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '16px', marginTop: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 750, color: '#0f172a' }}>Total Score</span>
                          <strong style={{ fontSize: '20px', fontWeight: 800, color: '#2563eb' }}>
                            {job.match.overallScore} / 100
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Key Reasons / Concerns / Recommendation */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                      <div>
                        <h3 style={{ fontSize: '15px', fontWeight: 750, color: '#0f172a', margin: '0 0 12px 0' }}>Key Reasons</h3>
                        <div className="reasons-checklist" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                          {job.match.strengths.length === 0 ? (
                            <span style={{ color: '#64748b', fontSize: '13px' }}>No specific strengths calculated.</span>
                          ) : (
                            job.match.strengths.map((str, idx) => (
                              <div className="reasons-check-item" key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: '13.5px', color: '#1e293b' }}>
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="#10b981"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  style={{ width: '16px', height: '16px', flexShrink: 0, marginTop: '2px' }}
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                                <span>{str}</span>
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      {job.match.concerns.length > 0 && (
                        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', padding: '14px', borderRadius: '8px', color: '#78350f' }}>
                          <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', fontWeight: 750 }}>Main Concern</h4>
                          <p style={{ margin: 0, fontSize: '13px', fontWeight: 500, lineHeight: 1.5 }}>{job.match.concerns[0]}</p>
                        </div>
                      )}

                      <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', padding: '14px', borderRadius: '8px', color: '#1e40af' }}>
                        <h4 style={{ margin: '0 0 6px 0', fontSize: '13px', fontWeight: 750 }}>Recommendation</h4>
                        <p style={{ margin: 0, fontSize: '13px', fontWeight: 500, lineHeight: 1.5 }}>{recDescription}</p>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}

            {activeTab === 'requirements' && (
              <div>
                <h2>Job Requirements</h2>
                <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px', margin: 0 }}>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Seniority</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>{job.analysis ? formatEnum(job.analysis.seniority) : 'Unknown'}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Minimum Experience</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>
                      {job.analysis?.minimumYearsExperience !== undefined
                        ? `${job.analysis.minimumYearsExperience} years`
                        : 'Not listed'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Workplace Type</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>{formatEnum(job.workplaceType)}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Employment Type</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>{formatEnum(job.employmentType)}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Salary Range</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>{formatSalary(job.salary)}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Expiration Date</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>{job.expiresAt ? formatDateFull(job.expiresAt) : 'Not listed'}</dd>
                  </div>
                </dl>

                {job.analysis?.educationRequirements && job.analysis.educationRequirements.length > 0 && (
                  <div style={{ marginTop: '24px', borderTop: '1px solid #e2e8f0', paddingTop: '16px' }}>
                    <h3 style={{ fontSize: '14px', fontWeight: 750, marginBottom: '12px' }}>Education Requirements</h3>
                    <ul style={{ paddingLeft: '20px', margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {job.analysis.educationRequirements.map((edu) => (
                        <li key={edu} style={{ fontSize: '13.5px', color: '#334155', fontWeight: 500 }}>
                          {edu}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'skills' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '20px' }}>
                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 750, color: '#047857', borderBottom: '2px solid #a7f3d0', paddingBottom: '8px', margin: '0 0 12px 0' }}>Matched Skills</h3>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(job.match?.matchedSkills.length ?? 0) === 0 ? (
                      <li style={{ color: '#64748b', fontSize: '13px' }}>None matched yet</li>
                    ) : (
                      job.match?.matchedSkills.map((skill) => (
                        <li key={skill} style={{ fontWeight: 600, color: '#15803d', fontSize: '13.5px' }}>
                          ✓ {skill}
                        </li>
                      ))
                    )}
                  </ul>
                </div>

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 750, color: '#b91c1c', borderBottom: '2px solid #fecaca', paddingBottom: '8px', margin: '0 0 12px 0' }}>Missing Required Skills</h3>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(job.match?.missingSkills.length ?? 0) === 0 ? (
                      <li style={{ color: '#64748b', fontSize: '13px' }}>No required skills missing</li>
                    ) : (
                      job.match?.missingSkills.map((skill) => (
                        <li key={skill} style={{ fontWeight: 600, color: '#b91c1c', fontSize: '13.5px' }}>
                          ✗ {skill}
                        </li>
                      ))
                    )}
                  </ul>
                </div>

                <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 750, color: '#1d4ed8', borderBottom: '2px solid #bfdbfe', paddingBottom: '8px', margin: '0 0 12px 0' }}>Preferred Skills</h3>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(job.analysis?.preferredSkills.length ?? 0) === 0 ? (
                      <li style={{ color: '#64748b', fontSize: '13px' }}>None listed</li>
                    ) : (
                      job.analysis?.preferredSkills.map((skill) => (
                        <li key={skill} style={{ color: '#1e40af', fontSize: '13.5px', fontWeight: 600 }}>
                          • {skill}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>
            )}

            {activeTab === 'language' && (
              <div>
                <h2>Language Requirements</h2>
                <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px', margin: 0 }}>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>German Requirement</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>
                      {job.analysis
                        ? `${formatEnum(job.analysis.germanRequirement)}${job.analysis.germanLevel ? ` (Level ${job.analysis.germanLevel})` : ''}`
                        : 'Not Analyzed'}
                    </dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>English Requirement</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>
                      {job.analysis
                        ? formatEnum(job.analysis.englishRequirement)
                        : 'Not Analyzed'}
                    </dd>
                  </div>
                </dl>

                {job.analysis?.evidence && job.analysis.evidence.length > 0 && (
                  <div style={{ marginTop: '24px' }}>
                    <h3 style={{ fontSize: '14px', fontWeight: 750, marginBottom: '12px' }}>Extracted Evidence</h3>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {job.analysis.evidence.map((ev: any, idx: number) => {
                        const snippet = ev.text ?? ev.snippet ?? JSON.stringify(ev);
                        return (
                          <div
                            key={idx}
                            style={{
                              fontSize: '13px',
                              color: '#475569',
                              fontStyle: 'italic',
                              padding: '10px 14px',
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              borderRadius: '6px',
                            }}
                          >
                            "{snippet}"
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'company' && (
              <div>
                <h2>Company & Source References</h2>
                <dl style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '16px', margin: 0 }}>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Company Name</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>{job.company.name}</dd>
                  </div>
                  <div>
                    <dt style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Website</dt>
                    <dd style={{ fontSize: '14px', fontWeight: 600, margin: '4px 0 0 0' }}>
                      {job.company.websiteUrl ? (
                        <a href={job.company.websiteUrl} target="_blank" rel="noreferrer" style={{ color: '#2563eb', textDecoration: 'underline' }}>
                          {job.company.websiteUrl}
                        </a>
                      ) : (
                        'Not listed'
                      )}
                    </dd>
                  </div>
                </dl>

                <div style={{ marginTop: '24px' }}>
                  <h3 style={{ fontSize: '14px', fontWeight: 750, marginBottom: '12px' }}>Collector Sources</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {job.sourceReferences.map((ref) => (
                      <div
                        key={`${ref.sourceId}-${ref.originalUrl}`}
                        style={{
                          padding: '16px',
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '12px',
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <strong style={{ fontSize: '14px', color: '#0f172a' }}>{ref.sourceName}</strong>
                          <span style={{ fontSize: '12px', color: '#64748b', fontWeight: 500 }}>
                            Type: {formatEnum(ref.sourceType)} • Seen: {formatDateFull(ref.lastSeenAt)}
                          </span>
                        </div>
                        <a
                          href={ref.originalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="secondary-button"
                          style={{ fontSize: '12px', padding: '8px 16px', textDecoration: 'none' }}
                        >
                          Visit Source
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'description' && (
              <div>
                <h2>Full Job Description</h2>
                <p
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.6,
                    color: '#334155',
                    whiteSpace: 'pre-wrap',
                    marginTop: '16px',
                    fontWeight: 500,
                  }}
                >
                  {job.descriptionText}
                </p>
              </div>
            )}
          </div>
        </Card>
      </PageContainer>
    </AppShell>
  );
}

function formatSalary(salary: {
  minimum: number | null;
  maximum: number | null;
  currency: string | null;
}) {
  if (salary.minimum === null && salary.maximum === null) {
    return 'Not listed';
  }
  return `${salary.minimum ?? 'Any'} - ${salary.maximum ?? 'Any'} ${salary.currency ?? ''}`.trim();
}

function formatDateFull(value: string): string {
  try {
    return new Intl.DateTimeFormat('en', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(value));
  } catch {
    return value;
  }
}

function formatEnum(value: string): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
