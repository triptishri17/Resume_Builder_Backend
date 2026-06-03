import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { AiService } from '../ai.service';
import { GenerateResumeDto } from '../dto/generate-resume.dto';

export const AI_QUEUE = 'ai-processing';

export enum AiJobType {
  GENERATE_RESUME = 'generate-resume',
  OPTIMIZE_SECTION = 'optimize-section',
  CALCULATE_ATS = 'calculate-ats',
  GENERATE_COVER_LETTER = 'generate-cover-letter',
}

@Processor(AI_QUEUE)
export class AiProcessor {
  private readonly logger = new Logger(AiProcessor.name);

  constructor(private readonly aiService: AiService) {}

  @Process(AiJobType.GENERATE_RESUME)
  async handleGenerateResume(job: Job<{ payload: GenerateResumeDto; userId: string }>) {
    this.logger.log(`Processing AI generate-resume job ${job.id} for user ${job.data.userId}`);
    try {
      const result = await this.aiService.generateResume(job.data.payload, job.data.userId);
      await job.progress(100);
      return result;
    } catch (error) {
      this.logger.error(`Failed AI generate-resume job ${job.id}:`, error);
      throw error;
    }
  }

  @Process(AiJobType.OPTIMIZE_SECTION)
  async handleOptimizeSection(
    job: Job<{ section: string; content: string; userId: string; jobDescription?: string }>,
  ) {
    this.logger.log(`Processing optimize-section job ${job.id}`);
    try {
      const result = await this.aiService.optimizeSection(
        job.data.section,
        job.data.content,
        job.data.userId,
        job.data.jobDescription,
      );
      await job.progress(100);
      return result;
    } catch (error) {
      this.logger.error(`Failed optimize-section job ${job.id}:`, error);
      throw error;
    }
  }

  @Process(AiJobType.CALCULATE_ATS)
  async handleCalculateAts(
    job: Job<{ resume: any; jobDescription: string; userId: string }>,
  ) {
    this.logger.log(`Processing calculate-ats job ${job.id}`);
    try {
      const result = await this.aiService.calculateAtsScore(
        job.data.resume,
        job.data.jobDescription,
        job.data.userId,
      );
      await job.progress(100);
      return result;
    } catch (error) {
      this.logger.error(`Failed calculate-ats job ${job.id}:`, error);
      throw error;
    }
  }

  @Process(AiJobType.GENERATE_COVER_LETTER)
  async handleGenerateCoverLetter(
    job: Job<{ resumeData: any; jobDescription: string; companyName: string; userId: string }>,
  ) {
    this.logger.log(`Processing generate-cover-letter job ${job.id}`);
    try {
      const result = await this.aiService.generateCoverLetter(
        job.data.resumeData,
        job.data.jobDescription,
        job.data.companyName,
        job.data.userId,
      );
      await job.progress(100);
      return result;
    } catch (error) {
      this.logger.error(`Failed generate-cover-letter job ${job.id}:`, error);
      throw error;
    }
  }
}
