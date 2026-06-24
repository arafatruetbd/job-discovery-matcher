import { describe, expect, it } from 'vitest';
import { buildProfileRequest, emptyProfileFormValues, validateProfileForm } from './profile-form';

describe('profile form helpers', () => {
  it('does not inject a blank skill into a new profile form', () => {
    const values = {
      ...emptyProfileFormValues,
      targetRolesText: 'Backend Engineer',
    };

    expect(validateProfileForm(values)).toEqual([]);
    expect(buildProfileRequest(values).skills).toEqual([]);
  });

  it('reports field-level errors while preserving valid entered input', () => {
    const values = {
      ...emptyProfileFormValues,
      displayName: 'Arafat Hossain',
      targetRolesText: 'Backend Engineer',
      totalYearsExperience: -1,
      skills: [
        { displayName: 'Node.js', level: 'ADVANCED', yearsExperience: 4, priority: 5 },
        { displayName: ' node.js ', level: 'INTERMEDIATE', yearsExperience: 2, priority: 3 },
      ],
    };

    const errors = validateProfileForm(values);
    const payload = buildProfileRequest(values);

    expect(errors).toEqual(
      expect.arrayContaining([
        { field: 'totalYearsExperience', message: 'Experience cannot be negative.' },
        {
          field: 'skills.1.displayName',
          message: 'Skill names must be unique after normalization.',
        },
      ]),
    );
    expect(payload.displayName).toBe('Arafat Hossain');
    expect(payload.targetRoles).toEqual(['Backend Engineer']);
  });
});
