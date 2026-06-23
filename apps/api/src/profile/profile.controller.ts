import type { CandidateProfileResponse } from '@job-matcher/shared';
import { Body, Controller, Delete, Get, HttpCode, Put } from '@nestjs/common';
import { ProfileService } from './profile.service.js';

@Controller('profile')
export class ProfileController {
  constructor(private readonly profileService: ProfileService) {}

  @Get()
  async getProfile(): Promise<CandidateProfileResponse> {
    return this.profileService.getProfile();
  }

  @Put()
  async upsertProfile(@Body() body: unknown): Promise<CandidateProfileResponse> {
    return this.profileService.upsertProfile(body);
  }

  @Delete()
  @HttpCode(204)
  async resetProfile(): Promise<void> {
    await this.profileService.resetProfile();
  }
}
