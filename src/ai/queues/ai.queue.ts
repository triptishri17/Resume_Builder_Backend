import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { AI_QUEUE, AiJobType } from './ai.processor';
import { GenerateResumeDto } from '../dto/generate-resume.dto';

@Injectable()
export class AiQueue {
  private readonly logger = new Logger(AiQueue.name);

  constructor(@InjectQueue(AI_QUEUE) private aiQueue: Queue) {}

  async addGenerateResumeJob(payload: GenerateResumeDto, userId: string) {
    const job = await this.aiQueue.add(
      AiJobType.GENERATE_RESUME,
      { payload, userId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 50,
        removeOnFail: 20,
      },
    );
    this.logger.log(`Queued generate-resume job ${job.id} for user ${userId}`);
    return { jobId: job.id, status: 'queued' };
  }

  async addOptimizeSectionJob(
    section: string,
    content: string,
    userId: string,
    jobDescription?: string,
  ) {
    const job = await this.aiQueue.add(
      AiJobType.OPTIMIZE_SECTION,
      { section, content, userId, jobDescription },
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
    return { jobId: job.id, status: 'queued' };
  }

  async addAtsScoreJob(resume: any, jobDescription: string, userId: string) {
    const job = await this.aiQueue.add(
      AiJobType.CALCULATE_ATS,
      { resume, jobDescription, userId },
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
    return { jobId: job.id, status: 'queued' };
  }

  async addCoverLetterJob(
    resumeData: any,
    jobDescription: string,
    companyName: string,
    userId: string,
  ) {
    const job = await this.aiQueue.add(
      AiJobType.GENERATE_COVER_LETTER,
      { resumeData, jobDescription, companyName, userId },
      { attempts: 3, backoff: { type: 'exponential', delay: 1000 } },
    );
    return { jobId: job.id, status: 'queued' };
  }

  async getJobStatus(jobId: string) {
    const job = await this.aiQueue.getJob(jobId);
    if (!job) return { status: 'not_found' };

    const state = await job.getState();
    const progress = job.progress();

    return {
      jobId: job.id,
      status: state,
      progress,
      result: state === 'completed' ? await job.returnvalue : null,
      failedReason: state === 'failed' ? job.failedReason : null,
    };
  }
}
