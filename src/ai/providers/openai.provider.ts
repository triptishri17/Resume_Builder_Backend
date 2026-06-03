import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { AIProvider } from '../interfaces/ai-provider.interface';
import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';
import { PromptBuilderService, AiPromptMessage } from '../services/prompt-builder.service';
import { OPENAI_MODEL_MAP } from '../constants/ai.constants';
import { AiResponse, AiSectionResult, AtsScoreResult, CoverLetterResult, GrammarResult, KeywordSuggestionResult, SummaryResult, ImproveResumeResult, AIRequestOptions } from '../interfaces/ai-response.interface';
import { normalizeResumeResponse, safeJsonParse } from '../utils/ai-normalizer';
import { resolveApiKey } from '../utils/provider-config.util';

@Injectable()
export class OpenAIProvider implements AIProvider {
  readonly providerName = 'openai' as const;
  private readonly apiKey?: string;
  private client: OpenAI | null = null;

  constructor(
    private configService: ConfigService,
    private promptBuilder: PromptBuilderService,
  ) {
    this.apiKey = resolveApiKey(this.configService, ['openai.apiKey', 'OPENAI_API_KEY']);
    if (this.apiKey) {
      this.client = new OpenAI({ apiKey: this.apiKey });
    }
  }

  isConfigured(): boolean {
    return Boolean(this.client);
  }

  private getClient(): OpenAI {
    if (!this.client) {
      throw new InternalServerErrorException('OpenAI API key is not configured');
    }
    return this.client;
  }

  async generateResume(input: GenerateResumeDto, options?: AIRequestOptions): Promise<AiResponse> {
    const messages = this.promptBuilder.buildResumeMessages(input);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.7, 3000, options);
    return normalizeResumeResponse(json);
  }

  async improveResume(input: any, options?: AIRequestOptions): Promise<ImproveResumeResult> {
    const messages = this.promptBuilder.buildImproveResumeMessages(input);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.7, 2000, options);
    return {
      improvedResume: normalizeResumeResponse(json.improvedResume || json),
      notes: Array.isArray(json.notes) ? json.notes : [],
    };
  }

  async generateSummary(input: any, options?: AIRequestOptions): Promise<SummaryResult> {
    const messages = this.promptBuilder.buildSummaryMessages(input);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.7, 1000, options);
    return { summary: String(json.summary || '') };
  }

  async optimizeSection(input: OptimizeSectionDto, options?: AIRequestOptions): Promise<AiSectionResult> {
    const messages = this.promptBuilder.buildOptimizeSectionMessages(input);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.6, 1500, options);
    return {
      optimized: String(json.optimized || ''),
      improvements: Array.isArray(json.improvements) ? json.improvements : [],
    };
  }

  async calculateAtsScore(input: AtsScoreDto, options?: AIRequestOptions): Promise<AtsScoreResult> {
    const messages = this.promptBuilder.buildAtsScoreMessages(input);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.3, 1500, options);
    return {
      score: Number(json.score || 0),
      matchedKeywords: Array.isArray(json.matchedKeywords) ? json.matchedKeywords : [],
      missingKeywords: Array.isArray(json.missingKeywords) ? json.missingKeywords : [],
      suggestions: Array.isArray(json.suggestions) ? json.suggestions : [],
      breakdown: typeof json.breakdown === 'object' ? json.breakdown : undefined,
    };
  }

  async generateCoverLetter(input: CoverLetterDto, options?: AIRequestOptions): Promise<CoverLetterResult> {
    const messages = this.promptBuilder.buildCoverLetterMessages(input);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.8, 1500, options);
    return {
      coverLetter: String(json.coverLetter || ''),
      wordCount: Number(json.wordCount || 0),
    };
  }

  async improveGrammar(text: string, options?: AIRequestOptions): Promise<GrammarResult> {
    const messages = this.promptBuilder.buildGrammarMessages(text);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.3, 1000, options);
    return {
      corrected: String(json.corrected || ''),
      changes: Array.isArray(json.changes) ? json.changes : [],
    };
  }

  async suggestKeywords(input: { jobTitle: string; skills: string[] }, options?: AIRequestOptions): Promise<KeywordSuggestionResult> {
    const messages = this.promptBuilder.buildSuggestKeywordsMessages(input.jobTitle, input.skills);
    const json = await this.sendChat(messages, this.getModel(options?.preferredModel), 0.5, 1000, options);
    return {
      keywords: Array.isArray(json.keywords) ? json.keywords : [],
      categories: typeof json.categories === 'object' ? json.categories : {},
    };
  }

  private getModel(preferredModel?: string): string {
    const normalized = preferredModel?.toLowerCase();
    if (normalized === 'gpt-4o' || normalized === 'gpt4o') {
      return OPENAI_MODEL_MAP['gpt-4o'];
    }
    if (normalized === 'gpt-4-turbo' || normalized === 'gpt4turbo') {
      return OPENAI_MODEL_MAP['gpt-4-turbo'];
    }

    return this.configService.get<string>('OPENAI_MODEL') || OPENAI_MODEL_MAP['gpt-4o'];
  }

  private async sendChat(messages: AiPromptMessage[], model: string, temperature: number, maxTokens: number, options?: AIRequestOptions): Promise<any> {
    try {
      const response = await this.getClient().chat.completions.create({
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        response_format: { type: 'json_object' },
      });

      const raw = response.choices?.[0]?.message?.content;
      return safeJsonParse(raw as string);
    } catch (error) {
      throw new InternalServerErrorException(`OpenAI provider error: ${error?.message || error}`);
    }
  }
}
