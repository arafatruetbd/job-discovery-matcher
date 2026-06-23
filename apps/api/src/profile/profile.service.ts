import type { CandidateProfileResponse } from '@job-matcher/shared';
import { Injectable } from '@nestjs/common';
import { ProfileDatabaseService } from '@job-matcher/database';
import { invalidProfile, profileNotConfigured } from './profile.errors.js';
import { validateProfileRequest } from './profile.validation.js';

@Injectable()
export class ProfileService {
  constructor(private readonly database: ProfileDatabaseService) {}

  async getProfile(): Promise<CandidateProfileResponse> {
    const profile = await this.database.getProfile();
    if (!profile) {
      throw profileNotConfigured();
    }
    return profile;
  }

  async upsertProfile(body: unknown): Promise<CandidateProfileResponse> {
    const validation = validateProfileRequest(body);
    if (!validation.value) {
      throw invalidProfile(validation.errors);
    }

    return this.database.upsertProfile(validation.value);
  }

  async resetProfile(): Promise<void> {
    await this.database.resetProfile();
  }
}
