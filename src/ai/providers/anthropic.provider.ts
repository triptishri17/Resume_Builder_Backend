import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIProvider } from '../interfaces/ai-provider.interface';
import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';
import { PromptBuilderService, AiPromptMessage } from '../services/prompt-builder.service';
import { ANTHROPIC_MODEL_MAP } from '../constants/ai.constants';
import { AiResponse, AiSectionResult, AtsScoreResult, CoverLetterResult, GrammarResult, KeywordSuggestionResult, SummaryResult, ImproveResumeResult, AIRequestOptions } from '../interfaces/ai-response.interface';
import { normalizeResumeResponse, safeJsonParse } from '../utils/ai-normalizer';
import { resolveApiKey } from '../utils/provider-config.util';

@Injectable()
export class AnthropicProvider implements AIProvider {
  readonly providerName = 'anthropic' as const;
  private readonly apiKey?: string;

  constructor(
    private configService: ConfigService,
    private promptBuilder: PromptBuilderService,
  ) {
    this.apiKey = resolveApiKey(this.configService, ['anthropic.apiKey', 'ANTHROPIC_API_KEY']);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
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
    if (normalized === 'claude-3.5-sonnet' || normalized === 'claude3.5sonnet') {
      return ANTHROPIC_MODEL_MAP['claude-3.5-sonnet'];
    }
    if (normalized === 'claude-3-opus' || normalized === 'claude3opus') {
      return ANTHROPIC_MODEL_MAP['claude-3-opus'];
    }
    return this.configService.get<string>('ANTHROPIC_MODEL') || ANTHROPIC_MODEL_MAP['claude-3.5-sonnet'];
  }

  private async sendChat(messages: AiPromptMessage[], model: string, temperature: number, maxTokens: number, _options?: AIRequestOptions): Promise<any> {
    if (!this.apiKey) {
      throw new InternalServerErrorException('ANTHROPIC_API_KEY is not configured');
    }

    try {
      const systemMessage = messages.find((message) => message.role === 'system')?.content || '';
      const userContent = messages
        .filter((message) => message.role === 'user')
        .map((message) => message.content)
        .join('\n\n');

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          temperature,
          system: systemMessage,
          messages: [{ role: 'user', content: userContent }],
        }),
      });

      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error?.message || JSON.stringify(body));
      }

      const raw = body?.content?.[0]?.text;
      if (!raw) {
        throw new Error('Empty response from Anthropic');
      }

      return safeJsonParse(raw);
    } catch (error) {
      throw new InternalServerErrorException(`Anthropic provider error: ${error?.message || error}`);
    }
  }
}
