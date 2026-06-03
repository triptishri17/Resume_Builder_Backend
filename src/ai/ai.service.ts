import {
  Injectable,
  Logger,
  HttpException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UsersService } from '../users/users.service';
import { GenerateResumeDto } from './dto/generate-resume.dto';
import { OptimizeSectionDto } from './dto/optimize-section.dto';
import { AtsScoreDto } from './dto/ats-score.dto';
import { CoverLetterDto } from './dto/cover-letter.dto';
import { AiOrchestratorService } from './services/ai-orchestrator.service';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly usersService: UsersService,
    private readonly aiOrchestrator: AiOrchestratorService,
  ) {}

  private rethrowAiError(operation: string, error: unknown): never {
    if (error instanceof HttpException) {
      throw error;
    }
    const message = error instanceof Error ? error.message : String(error);
    this.logger.error(`${operation} failed: ${message}`, error instanceof Error ? error.stack : undefined);
    throw new ServiceUnavailableException(`${operation} failed: ${message}`);
  }

  async generateResume(input: GenerateResumeDto, userId: string): Promise<any> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.generateResume(input, { provider: input.provider });
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('generateResume', error);
    }
  }

  async optimizeSection(
    section: string,
    content: string,
    userId: string,
    jobDescription?: string,
    provider?: string,
  ): Promise<{ optimized: string; improvements: string[] }> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.optimizeSection(
        { section, content, jobDescription, provider } as OptimizeSectionDto,
        { provider },
      );
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('optimizeSection', error);
    }
  }

  async calculateAtsScore(
    resume: any,
    jobDescription: string,
    userId: string,
    provider?: string,
  ): Promise<any> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.calculateAtsScore(
        { resume, jobDescription, provider } as AtsScoreDto,
        { provider },
      );
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('calculateAtsScore', error);
    }
  }

  async generateCoverLetter(
    resumeData: any,
    jobDescription: string,
    companyName: string,
    userId: string,
    provider?: string,
  ): Promise<any> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.generateCoverLetter(
        { resumeData, jobDescription, companyName, provider } as CoverLetterDto,
        { provider },
      );
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('generateCoverLetter', error);
    }
  }

  async improveGrammar(text: string, userId: string, provider?: string): Promise<any> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.improveGrammar(text, { provider });
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('improveGrammar', error);
    }
  }

  async suggestKeywords(jobTitle: string, skills: string[], userId: string, provider?: string): Promise<any> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.suggestKeywords({ jobTitle, skills }, { provider });
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('suggestKeywords', error);
    }
  }

  async improveResume(resumeData: any, userId: string, provider?: string): Promise<any> {
    await this.usersService.checkAiLimit(userId);
    try {
      const result = await this.aiOrchestrator.improveResume(resumeData, { provider });
      await this.usersService.incrementAiCall(userId);
      return result;
    } catch (error) {
      this.rethrowAiError('improveResume', error);
    }
  }
}
