import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIProvider } from '../interfaces/ai-provider.interface';
import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';
import { PromptBuilderService, AiPromptMessage } from '../services/prompt-builder.service';
import { GEMINI_MODEL_MAP } from '../constants/ai.constants';
import { AiResponse, AiSectionResult, AtsScoreResult, CoverLetterResult, GrammarResult, KeywordSuggestionResult, SummaryResult, ImproveResumeResult, AIRequestOptions } from '../interfaces/ai-response.interface';
import { normalizeResumeResponse, safeJsonParse } from '../utils/ai-normalizer';
import { resolveApiKey } from '../utils/provider-config.util';

@Injectable()
export class GeminiProvider implements AIProvider {
  readonly providerName = 'gemini' as const;
  private readonly apiKey?: string;

  constructor(
    private configService: ConfigService,
    private promptBuilder: PromptBuilderService,
  ) {
    this.apiKey = resolveApiKey(this.configService, ['gemini.apiKey', 'GEMINI_API_KEY']);
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey);
  }

  async generateResume(input: GenerateResumeDto, options?: AIRequestOptions): Promise<AiResponse> {
    const prompt = this.buildPrompt(input);
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.7, 3000, options);
    return normalizeResumeResponse(json);
  }

  async improveResume(input: any, options?: AIRequestOptions): Promise<ImproveResumeResult> {
    const prompt = this.buildPrompt(input, 'improveResume');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.7, 2000, options);
    return {
      improvedResume: normalizeResumeResponse(json.improvedResume || json),
      notes: Array.isArray(json.notes) ? json.notes : [],
    };
  }

  async generateSummary(input: any, options?: AIRequestOptions): Promise<SummaryResult> {
    const prompt = this.buildPrompt(input, 'summary');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.7, 1000, options);
    return { summary: String(json.summary || '') };
  }

  async optimizeSection(input: OptimizeSectionDto, options?: AIRequestOptions): Promise<AiSectionResult> {
    const prompt = this.buildPrompt(input, 'optimizeSection');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.6, 1500, options);
    return {
      optimized: String(json.optimized || ''),
      improvements: Array.isArray(json.improvements) ? json.improvements : [],
    };
  }

  async calculateAtsScore(input: AtsScoreDto, options?: AIRequestOptions): Promise<AtsScoreResult> {
    const prompt = this.buildPrompt(input, 'atsScore');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.3, 1500, options);
    return {
      score: Number(json.score || 0),
      matchedKeywords: Array.isArray(json.matchedKeywords) ? json.matchedKeywords : [],
      missingKeywords: Array.isArray(json.missingKeywords) ? json.missingKeywords : [],
      suggestions: Array.isArray(json.suggestions) ? json.suggestions : [],
      breakdown: typeof json.breakdown === 'object' ? json.breakdown : undefined,
    };
  }

  async generateCoverLetter(input: CoverLetterDto, options?: AIRequestOptions): Promise<CoverLetterResult> {
    const prompt = this.buildPrompt(input, 'coverLetter');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.8, 1500, options);
    return {
      coverLetter: String(json.coverLetter || ''),
      wordCount: Number(json.wordCount || 0),
    };
  }

  async improveGrammar(text: string, options?: AIRequestOptions): Promise<GrammarResult> {
    const prompt = this.promptBuilder.buildGrammarMessages(text).map((message) => message.content).join('\n');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.3, 1000, options);
    return {
      corrected: String(json.corrected || ''),
      changes: Array.isArray(json.changes) ? json.changes : [],
    };
  }

  async suggestKeywords(input: { jobTitle: string; skills: string[] }, options?: AIRequestOptions): Promise<KeywordSuggestionResult> {
    const prompt = this.promptBuilder.buildSuggestKeywordsMessages(input.jobTitle, input.skills).map((message) => message.content).join('\n');
    const json = await this.sendPrompt(prompt, this.getModel(options?.preferredModel), 0.5, 1000, options);
    return {
      keywords: Array.isArray(json.keywords) ? json.keywords : [],
      categories: typeof json.categories === 'object' ? json.categories : {},
    };
  }

  private getModel(preferredModel?: string): string {
    const normalized = preferredModel?.toLowerCase();
    if (normalized === 'gemini-1.5-pro' || normalized === '1.5-pro') {
      return GEMINI_MODEL_MAP['gemini-1.5-pro'];
    }
    if (normalized === 'gemini-flash' || normalized === 'flash') {
      return GEMINI_MODEL_MAP['gemini-flash'];
    }
    return this.configService.get<string>('GEMINI_MODEL') || GEMINI_MODEL_MAP['gemini-1.5-pro'];
  }

  private buildPrompt(input: any, mode: 'resume' | 'improveResume' | 'summary' | 'optimizeSection' | 'atsScore' | 'coverLetter' = 'resume'): string {
    if (mode === 'improveResume') {
      return this.promptBuilder.buildImproveResumeMessages(input).map((message) => message.content).join('\n');
    }
    if (mode === 'summary') {
      return this.promptBuilder.buildSummaryMessages(input).map((message) => message.content).join('\n');
    }
    if (mode === 'optimizeSection') {
      return this.promptBuilder.buildOptimizeSectionMessages(input).map((message) => message.content).join('\n');
    }
    if (mode === 'atsScore') {
      return this.promptBuilder.buildAtsScoreMessages(input).map((message) => message.content).join('\n');
    }
    if (mode === 'coverLetter') {
      return this.promptBuilder.buildCoverLetterMessages(input).map((message) => message.content).join('\n');
    }
    return this.promptBuilder.buildResumeMessages(input).map((message) => message.content).join('\n');
  }

  private async sendPrompt(prompt: string, model: string, temperature: number, maxTokens: number, _options?: AIRequestOptions): Promise<any> {
    if (!this.apiKey) {
      throw new InternalServerErrorException('Gemini API key is not configured');
    }

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
            responseMimeType: 'application/json',
          },
        }),
      });

      const body = await response.json();
      if (!response.ok) {
        throw new Error(body?.error?.message || JSON.stringify(body));
      }

      const raw = body?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) {
        throw new Error('Empty response from Gemini');
      }

      return safeJsonParse(raw);
    } catch (error) {
      throw new InternalServerErrorException(`Gemini provider error: ${error?.message || error}`);
    }
  }
}
