import { ProfileDatabaseService } from '@job-matcher/database';
import { Module } from '@nestjs/common';
import { ProfileController } from './profile.controller.js';
import { ProfileService } from './profile.service.js';

@Module({
  controllers: [ProfileController],
  providers: [ProfileDatabaseService, ProfileService],
})
export class ProfileModule {}
