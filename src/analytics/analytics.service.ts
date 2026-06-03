import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AnalyticsEvent, AnalyticsEventDocument } from './analytics-event.schema';

@Injectable()
export class AnalyticsService {
  private readonly logger = new Logger(AnalyticsService.name);

  constructor(
    @InjectModel(AnalyticsEvent.name)
    private analyticsModel: Model<AnalyticsEventDocument>,
  ) {}

  async trackEvent(userId: string, event: string, metadata?: Record<string, any>, resumeId?: string) {
    try {
      await this.analyticsModel.create({ userId, event, metadata, resumeId });
    } catch (error) {
      this.logger.error(`Failed to track event: ${error.message}`);
    }
  }

  async getUserStats(userId: string) {
    const [downloads, aiCalls, views] = await Promise.all([
      this.analyticsModel.countDocuments({ userId, event: 'resume_download' }),
      this.analyticsModel.countDocuments({ userId, event: { $in: ['ai_generate', 'ai_optimize', 'ai_cover_letter'] } }),
      this.analyticsModel.countDocuments({ userId, event: 'resume_view' }),
    ]);
    return { downloads, aiCalls, views };
  }

  async getResumeAnalytics(resumeId: string) {
    const events = await this.analyticsModel.find({ resumeId }).sort({ createdAt: -1 }).limit(100);
    const views = events.filter(e => e.event === 'resume_view').length;
    const downloads = events.filter(e => e.event === 'resume_download').length;
    return { views, downloads, events };
  }
}
