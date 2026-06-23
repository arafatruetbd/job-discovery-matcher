'use client';

import type {
  ApiErrorResponse,
  CandidateProfileResponse,
  UpsertProfileRequest,
} from '@job-matcher/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';
import { useFieldArray, useForm, type UseFormRegisterReturn } from 'react-hook-form';
import {
  buildProfileRequest,
  emptyProfileFormValues,
  profileToFormValues,
  validateProfileForm,
  type ProfileFormValues,
} from '../../lib/profile-form';
import { AppShell } from '../../components/AppShell';
import { PageContainer } from '../../components/PageContainer';
import { PageHeader } from '../../components/PageHeader';
import { Card } from '../../components/Card';
import { LoadingSkeleton } from '../../components/LoadingSkeleton';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1';

const languageLevels = ['NONE', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'NATIVE', 'UNKNOWN'];
const skillLevels = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'EXPERT'];
const employmentTypes = [
  'FULL_TIME',
  'PART_TIME',
  'WORKING_STUDENT',
  'INTERNSHIP',
  'CONTRACT',
  'TEMPORARY',
  'UNKNOWN',
];
const workplaceTypes = ['REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN'];
const workAuthorizations = [
  'AUTHORIZED_GERMANY',
  'STUDENT_RESIDENCE',
  'REQUIRES_SPONSORSHIP',
  'NOT_SPECIFIED',
];
const germanFilters = ['HIDE_INCOMPATIBLE', 'SHOW_WITH_WARNING', 'SHOW_ALL'];

type TabType = 'basic' | 'skills' | 'experience' | 'preferences' | 'languages' | 'work-auth';

interface TempSkill {
  displayName: string;
  level: string;
  yearsExperience: number | null;
  priority: number;
}

export function ProfilePageClient() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabType>('basic');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // Skill Editor Modal state
  const [editingSkillIndex, setEditingSkillIndex] = useState<number | 'new' | null>(null);
  const [tempSkill, setTempSkill] = useState<TempSkill>({
    displayName: '',
    level: 'INTERMEDIATE',
    yearsExperience: null,
    priority: 3,
  });
  const [skillModalError, setSkillModalError] = useState<string | null>(null);

  const form = useForm<ProfileFormValues>({
    defaultValues: emptyProfileFormValues,
  });
  const { fields, append, remove, update } = useFieldArray({ control: form.control, name: 'skills' });

  const profileQuery = useQuery({
    queryKey: ['profile'],
    queryFn: fetchProfile,
    retry: false,
  });

  useEffect(() => {
    if (profileQuery.data) {
      form.reset(profileToFormValues(profileQuery.data));
    } else if (profileQuery.error instanceof ProfileMissingError) {
      form.reset(emptyProfileFormValues);
    }
  }, [form, profileQuery.data, profileQuery.error]);

  const saveMutation = useMutation({
    mutationFn: saveProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(['profile'], profile);
      form.reset(profileToFormValues(profile));
      setFormError(null);
      setStatusMessage('Profile saved successfully');
      setTimeout(() => setStatusMessage(null), 5000);
    },
    onError: (error) => {
      setStatusMessage(null);
      applyApiErrors(error, form.setError, setFormError);
    },
  });

  const resetMutation = useMutation({
    mutationFn: resetProfile,
    onSuccess: () => {
      queryClient.setQueryData(['profile'], null);
      form.reset(emptyProfileFormValues);
      setShowResetConfirm(false);
      setFormError(null);
      setStatusMessage('Profile reset successfully.');
      setTimeout(() => setStatusMessage(null), 5000);
    },
    onError: () => {
      setFormError('The profile could not be reset. Please try again.');
    },
  });

  function handleEditSkill(index: number) {
    const item = fields[index];
    setTempSkill({
      displayName: item.displayName,
      level: item.level,
      yearsExperience: item.yearsExperience,
      priority: item.priority,
    });
    setSkillModalError(null);
    setEditingSkillIndex(index);
  }

  function handleAddSkillClick() {
    setTempSkill({
      displayName: '',
      level: 'INTERMEDIATE',
      yearsExperience: null,
      priority: 3,
    });
    setSkillModalError(null);
    setEditingSkillIndex('new');
  }

  function handleSaveSkill() {
    const name = tempSkill.displayName.trim();
    if (!name) {
      setSkillModalError('Skill name is required.');
      return;
    }

    const normalizedName = name.toLowerCase().replace(/\s+/g, ' ');
    const isDuplicate = fields.some((field, idx) => {
      if (editingSkillIndex !== 'new' && idx === editingSkillIndex) return false;
      return field.displayName.trim().toLowerCase().replace(/\s+/g, ' ') === normalizedName;
    });

    if (isDuplicate) {
      setSkillModalError('This skill is already listed in your profile.');
      return;
    }

    if (editingSkillIndex === 'new') {
      append(tempSkill);
    } else if (typeof editingSkillIndex === 'number') {
      update(editingSkillIndex, tempSkill);
    }
    setEditingSkillIndex(null);
  }

  function onSubmit(values: ProfileFormValues) {
    const errors = validateProfileForm(values);
    if (errors.length > 0) {
      for (const err of errors) {
        form.setError(apiFieldToFormField(err.field), { message: err.message });
      }
      setFormError('Form has validation errors. Please check active tabs.');
      return;
    }

    saveMutation.mutate(buildProfileRequest(values));
  }

  // Render Priority Star Icons
  const renderStars = (priority: number) => {
    const stars = [];
    for (let i = 1; i <= 5; i++) {
      if (i <= priority) {
        stars.push(
          <svg key={i} viewBox="0 0 24 24" style={{ width: '14px', height: '14px', fill: '#fbbf24', color: '#fbbf24' }}>
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      } else {
        stars.push(
          <svg key={i} viewBox="0 0 24 24" style={{ width: '14px', height: '14px', fill: 'none', color: '#e2e8f0' }} stroke="currentColor" strokeWidth="2">
            <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
          </svg>
        );
      }
    }
    return <div style={{ display: 'flex', gap: '2px' }}>{stars}</div>;
  };

  const getSkillLevelClass = (level: string) => {
    if (level === 'EXPERT' || level === 'ADVANCED') return 'success';
    if (level === 'INTERMEDIATE') return 'info';
    return 'warning';
  };

  if (profileQuery.isLoading) {
    return (
      <AppShell>
        <PageContainer>
          <PageHeader
            title="Profile"
            description="Configure your candidate profile and matching criteria."
          />
          <LoadingSkeleton type="profile" />
        </PageContainer>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageContainer>
        <PageHeader
          title="Profile"
          description="Configure your candidate profile and matching criteria."
          action={
            <div style={{ display: 'flex', gap: '12px' }}>
              <button
                className="secondary-button danger-text"
                type="button"
                onClick={() => setShowResetConfirm(true)}
              >
                Reset Profile
              </button>
              <button
                className="primary-button"
                type="button"
                onClick={() => void form.handleSubmit(onSubmit)()}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          }
        />

        <form
          onSubmit={(event) => void form.handleSubmit(onSubmit)(event)}
          noValidate
          style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}
        >
          {/* Card containing tabs and panel */}
          <Card>
            <nav className="profile-tabs" aria-label="Profile section tabs" style={{ borderBottom: '1px solid #e2e8f0', paddingBottom: '12px', display: 'flex', gap: '16px' }}>
              <button
                type="button"
                className={`profile-tab-btn ${activeTab === 'basic' ? 'active' : ''}`}
                onClick={() => setActiveTab('basic')}
              >
                Basic
              </button>
              <button
                type="button"
                className={`profile-tab-btn ${activeTab === 'skills' ? 'active' : ''}`}
                onClick={() => setActiveTab('skills')}
              >
                Skills
              </button>
              <button
                type="button"
                className={`profile-tab-btn ${activeTab === 'experience' ? 'active' : ''}`}
                onClick={() => setActiveTab('experience')}
              >
                Experience
              </button>
              <button
                type="button"
                className={`profile-tab-btn ${activeTab === 'preferences' ? 'active' : ''}`}
                onClick={() => setActiveTab('preferences')}
              >
                Preferences
              </button>
              <button
                type="button"
                className={`profile-tab-btn ${activeTab === 'languages' ? 'active' : ''}`}
                onClick={() => setActiveTab('languages')}
              >
                Languages
              </button>
              <button
                type="button"
                className={`profile-tab-btn ${activeTab === 'work-auth' ? 'active' : ''}`}
                onClick={() => setActiveTab('work-auth')}
              >
                Work Auth
              </button>
            </nav>

            <div className="tab-panel" style={{ minHeight: '350px' }}>
              {formError && <div className="inline-alert danger" role="alert" style={{ marginBottom: '20px' }}>{formError}</div>}

              {activeTab === 'basic' && (
                <div style={{ display: 'grid', gap: '20px' }}>
                  <h2>Basic Information</h2>
                  <div className="form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '20px' }}>
                    <Field
                      label="Candidate Name"
                      error={form.formState.errors.displayName?.message}
                    >
                      <input
                        placeholder="e.g. Arafat Hossain"
                        {...form.register('displayName')}
                      />
                    </Field>

                    <Field
                      label="Current Location"
                      error={form.formState.errors.currentLocation?.message}
                    >
                      <input
                        placeholder="e.g. Berlin, Germany"
                        {...form.register('currentLocation')}
                      />
                    </Field>

                    <Field
                      label="Total Years of Experience"
                      error={form.formState.errors.totalYearsExperience?.message}
                    >
                      <input
                        type="number"
                        step="0.5"
                        placeholder="e.g. 5"
                        {...form.register('totalYearsExperience', { valueAsNumber: true })}
                      />
                    </Field>
                  </div>
                </div>
              )}

              {activeTab === 'skills' && (
                <div className="panel-skills" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h2>Technical Skills</h2>
                      <p style={{ margin: 0, fontSize: '13px', color: '#64748b' }}>Configure your key engineering expertise levels and years.</p>
                    </div>
                    <button className="btn-add-skill primary-button" type="button" onClick={handleAddSkillClick}>
                      + Add Skill
                    </button>
                  </div>

                  <div className="skills-table-container">
                    <table className="skills-table">
                      <thead>
                        <tr>
                          <th>Skill</th>
                          <th>Level</th>
                          <th>Years</th>
                          <th>Priority</th>
                          <th style={{ width: '80px', textAlign: 'center' }}>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fields.map((field, index) => (
                          <tr key={field.id}>
                            <td style={{ fontWeight: 700 }}>{field.displayName || 'Unnamed Skill'}</td>
                            <td>
                              <span className={`status-badge status-${getSkillLevelClass(field.level)}`}>
                                {formatEnum(field.level)}
                              </span>
                            </td>
                            <td>{field.yearsExperience !== null ? `${field.yearsExperience} yrs` : '—'}</td>
                            <td>{renderStars(field.priority)}</td>
                            <td>
                              <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
                                <button
                                  type="button"
                                  style={{ background: 'none', border: 0, padding: 4, cursor: 'pointer', color: '#3b82f6' }}
                                  aria-label={`Edit skill ${field.displayName}`}
                                  onClick={() => handleEditSkill(index)}
                                >
                                  <svg viewBox="0 0 24 24" style={{ width: '16px', height: '16px', fill: 'none', stroke: 'currentColor', strokeWidth: '2.5' }}>
                                    <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 113 3L12 15l-4 1 1-4 9.5-9.5z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  style={{ background: 'none', border: 0, padding: 4, cursor: 'pointer', color: '#ef4444' }}
                                  aria-label={`Delete skill ${field.displayName}`}
                                  onClick={() => remove(index)}
                                >
                                  <svg viewBox="0 0 24 24" style={{ width: '16px', height: '16px', fill: 'none', stroke: 'currentColor', strokeWidth: '2.5' }}>
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                        {fields.length === 0 && (
                          <tr>
                            <td colSpan={5} style={{ textAlign: 'center', padding: '32px', color: '#64748b' }}>
                              No skills added yet. Click "+ Add Skill" to start adding skills.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'experience' && (
                <div style={{ display: 'grid', gap: '20px' }}>
                  <h2>Experience Settings</h2>
                  <Field
                    label="Target Roles (One role per line or comma separated)"
                    error={form.formState.errors.targetRolesText?.message}
                  >
                    <textarea rows={6} {...form.register('targetRolesText')} placeholder="e.g. Backend Engineer&#10;Full Stack Engineer" />
                  </Field>
                </div>
              )}

              {activeTab === 'preferences' && (
                <div style={{ display: 'grid', gap: '20px' }}>
                  <h2>Matching Preferences</h2>
                  <CheckboxGroup
                    label="Employment Types"
                    options={employmentTypes}
                    register={form.register('preferredEmploymentTypes')}
                  />

                  <CheckboxGroup
                    label="Workplace Types"
                    options={workplaceTypes}
                    register={form.register('preferredWorkplaceTypes')}
                  />

                  <Field
                    label="Preferred Locations (One location per line)"
                    error={form.formState.errors.preferredLocationsText?.message}
                  >
                    <textarea rows={3} {...form.register('preferredLocationsText')} placeholder="e.g. Germany&#10;Remote Europe" />
                  </Field>

                  <Field
                    label="Minimum Match Score"
                    error={form.formState.errors.minimumMatchScore?.message}
                  >
                    <input
                      type="number"
                      min={0}
                      max={100}
                      {...form.register('minimumMatchScore', { valueAsNumber: true })}
                    />
                  </Field>
                </div>
              )}

              {activeTab === 'languages' && (
                <div style={{ display: 'grid', gap: '20px' }}>
                  <h2>Language Settings</h2>
                  <SelectField
                    label="German level"
                    options={languageLevels}
                    register={form.register('germanLevel')}
                  />
                  <SelectField
                    label="English level"
                    options={languageLevels}
                    register={form.register('englishLevel')}
                  />
                  <SelectField
                    label="German Filtering Preference"
                    options={germanFilters}
                    register={form.register('germanFilterPreference')}
                  />
                </div>
              )}

              {activeTab === 'work-auth' && (
                <div style={{ display: 'grid', gap: '20px' }}>
                  <h2>Work Authorization</h2>
                  <SelectField
                    label="Category"
                    options={workAuthorizations}
                    register={form.register('workAuthorization')}
                  />
                  <p className="field-note" style={{ fontSize: '13px', color: '#64748b' }}>
                    Used only for job matching. This is not legal advice.
                  </p>
                </div>
              )}
            </div>

            {/* Footer with Reset and Save actions */}
            <div className="profile-footer" style={{ borderTop: '1px solid #e2e8f0', paddingTop: '20px', marginTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                className="secondary-button danger-text"
                type="button"
                onClick={() => setShowResetConfirm(true)}
              >
                Reset Profile
              </button>
              <button
                className="primary-button"
                type="submit"
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </Card>
        </form>

        {statusMessage && (
          <div className="profile-success-banner" role="status" style={{ marginTop: '16px', display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px', background: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: '8px', color: '#047857', fontWeight: 600 }}>
            <svg viewBox="0 0 24 24" style={{ width: '20px', height: '20px', fill: 'currentColor' }}>
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
            </svg>
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Reset Profile Modal Confirmation */}
        {showResetConfirm ? (
          <div className="dialog-backdrop" role="presentation">
            <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="reset-title">
              <h2 id="reset-title">Reset candidate profile?</h2>
              <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.5 }}>This removes the profile and existing match results.</p>
              <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.5 }}>Collected jobs and job analyses will remain.</p>
              <p style={{ color: '#475569', fontSize: '14px', lineHeight: 1.5 }}>Matching will be disabled until a new profile is created.</p>
              <div className="form-actions" style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setShowResetConfirm(false)}
                >
                  Cancel
                </button>
                <button
                  className="primary-button danger-button"
                  type="button"
                  disabled={resetMutation.isPending}
                  onClick={() => resetMutation.mutate()}
                >
                  {resetMutation.isPending ? 'Resetting...' : 'Reset Profile'}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {/* Skill Editor Modal */}
        {editingSkillIndex !== null && (
          <div className="dialog-backdrop" role="presentation">
            <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="skill-modal-title">
              <h2 id="skill-modal-title">
                {editingSkillIndex === 'new' ? 'Add Skill' : 'Edit Skill'}
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }}>
                <div className="form-group">
                  <label className="field-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 700 }}>Skill Name</label>
                  <input
                    value={tempSkill.displayName}
                    onChange={(e) => setTempSkill({ ...tempSkill, displayName: e.target.value })}
                    placeholder="e.g. React"
                    autoFocus
                  />
                  {skillModalError && <span className="field-error" style={{ color: '#ef4444', fontSize: '12px', marginTop: '4px', display: 'block' }}>{skillModalError}</span>}
                </div>

                <div className="form-group">
                  <label className="field-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 700 }}>Skill Level</label>
                  <select
                    value={tempSkill.level}
                    onChange={(e) => setTempSkill({ ...tempSkill, level: e.target.value })}
                  >
                    {skillLevels.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {formatEnum(lvl)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="field-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 700 }}>Years of Experience</label>
                  <input
                    type="number"
                    step="0.5"
                    value={tempSkill.yearsExperience ?? ''}
                    onChange={(e) =>
                      setTempSkill({
                        ...tempSkill,
                        yearsExperience: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                    placeholder="Optional (e.g. 2.5)"
                  />
                </div>

                <div className="form-group">
                  <label className="field-label" style={{ display: 'block', marginBottom: '6px', fontSize: '13px', fontWeight: 700 }}>Priority (1 - 5)</label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={tempSkill.priority}
                    onChange={(e) => setTempSkill({ ...tempSkill, priority: Number(e.target.value) })}
                  />
                </div>
              </div>

              <div className="form-actions" style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={() => setEditingSkillIndex(null)}
                >
                  Cancel
                </button>
                {editingSkillIndex !== 'new' && (
                  <button
                    className="secondary-button danger-text"
                    type="button"
                    onClick={() => {
                      remove(editingSkillIndex);
                      setEditingSkillIndex(null);
                    }}
                  >
                    Remove Skill
                  </button>
                )}
                <button className="primary-button" type="button" onClick={handleSaveSkill}>
                  {editingSkillIndex === 'new' ? 'Add' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}
      </PageContainer>
    </AppShell>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <span style={{ fontSize: '13px', color: '#475569', fontWeight: 750 }}>{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : null}
    </label>
  );
}

function SelectField({
  label,
  options,
  register,
}: {
  label: string;
  options: string[];
  register: UseFormRegisterReturn;
}) {
  return (
    <label className="field" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
      <span style={{ fontSize: '13px', color: '#475569', fontWeight: 750 }}>{label}</span>
      <select {...register}>
        {options.map((option) => (
          <option key={option} value={option}>
            {formatEnum(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function CheckboxGroup({
  label,
  options,
  register,
}: {
  label: string;
  options: string[];
  register: UseFormRegisterReturn;
}) {
  return (
    <fieldset className="checkbox-group" style={{ border: 0, margin: 0, padding: 0 }}>
      <legend style={{ fontSize: '13px', color: '#475569', fontWeight: 750, marginBottom: '8px' }}>{label}</legend>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
        {options.map((option) => (
          <label key={option} style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', padding: '8px 16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '20px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}>
            <input type="checkbox" value={option} {...register} style={{ width: 'auto' }} />
            <span>{formatEnum(option)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

async function fetchProfile(): Promise<CandidateProfileResponse> {
  const response = await fetch(`${API_BASE_URL}/profile`);
  if (response.status === 404) {
    throw new ProfileMissingError();
  }
  if (!response.ok) {
    throw new Error('Profile could not be loaded.');
  }
  return response.json() as Promise<CandidateProfileResponse>;
}

async function saveProfile(payload: UpsertProfileRequest): Promise<CandidateProfileResponse> {
  const response = await fetch(`${API_BASE_URL}/profile`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new ApiRequestError(await toApiError(response));
  }

  return response.json() as Promise<CandidateProfileResponse>;
}

async function resetProfile(): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/profile`, { method: 'DELETE' });
  if (!response.ok) {
    throw new Error('Profile could not be reset.');
  }
}

async function toApiError(response: Response): Promise<ApiErrorResponse> {
  try {
    return (await response.json()) as ApiErrorResponse;
  } catch {
    return {
      errorCode: 'INTERNAL_ERROR',
      message: 'The request failed.',
      requestId: 'req_unavailable',
      timestamp: new Date().toISOString(),
    };
  }
}

function applyApiErrors(
  error: unknown,
  setError: ReturnType<typeof useForm<ProfileFormValues>>['setError'],
  setFormError: (message: string) => void,
) {
  const apiError =
    error instanceof ApiRequestError
      ? error.response
      : {
          errorCode: 'INTERNAL_ERROR',
          message: 'The profile could not be saved. Please try again.',
          requestId: 'req_unavailable',
          timestamp: new Date().toISOString(),
        };
  if (apiError.details?.length) {
    for (const detail of apiError.details) {
      setError(apiFieldToFormField(detail.field), { message: detail.message });
    }
    setFormError(apiError.message);
    return;
  }
  setFormError(apiError.message ?? 'The profile could not be saved. Please try again.');
}

function apiFieldToFormField(field: string): keyof ProfileFormValues {
  if (field === 'targetRoles') {
    return 'targetRolesText';
  }
  if (field === 'preferredLocations') {
    return 'preferredLocationsText';
  }
  return field as keyof ProfileFormValues;
}

function formatEnum(value: string): string {
  if (!value) return '';
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

class ProfileMissingError extends Error {}

class ApiRequestError extends Error {
  constructor(readonly response: ApiErrorResponse) {
    super(response.message);
  }
}
