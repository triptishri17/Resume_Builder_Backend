import { Injectable, Logger, InternalServerErrorException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AIProvider, AIRequestOptions } from '../interfaces/ai-provider.interface';
import { AIProviderName, DEFAULT_AI_FALLBACK_ORDER, DEFAULT_AI_PROVIDER } from '../constants/ai.constants';
import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';
import { PromptBuilderService } from './prompt-builder.service';
import { OpenAIProvider } from '../providers/openai.provider';
import { AnthropicProvider } from '../providers/anthropic.provider';
import { GeminiProvider } from '../providers/gemini.provider';
import { MockProvider } from '../providers/mock.provider';
import { AiResponse, AiSectionResult, AtsScoreResult, CoverLetterResult, GrammarResult, KeywordSuggestionResult, SummaryResult, ImproveResumeResult } from '../interfaces/ai-response.interface';
import { isUsableApiKey, resolveApiKey } from '../utils/provider-config.util';

type AIProviderNameWithMock = AIProviderName | 'mock';

@Injectable()
export class AiOrchestratorService {
  private readonly logger = new Logger(AiOrchestratorService.name);
  private readonly providers: Record<AIProviderNameWithMock, AIProvider>;
  private readonly fallbackProviders: AIProviderName[];
  private readonly devMode: boolean;

  constructor(
    private configService: ConfigService,
    private promptBuilder: PromptBuilderService,
    private openaiProvider: OpenAIProvider,
    private anthropicProvider: AnthropicProvider,
    private geminiProvider: GeminiProvider,
    private mockProvider: MockProvider,
  ) {
    this.devMode = this.configService.get<boolean>('ai.devMode') || false;

    this.providers = {
      openai: openaiProvider,
      anthropic: anthropicProvider,
      gemini: geminiProvider,
      mock: mockProvider,
    };

    const fallbackOrder = this.configService
      .get<string>('ai.fallbackProviders')
      ?.split(',')
      .map((provider) => provider.trim() as AIProviderName)
      .filter((provider) => provider && provider in this.providers) as AIProviderName[];

    this.fallbackProviders = fallbackOrder.length ? fallbackOrder : DEFAULT_AI_FALLBACK_ORDER;

    if (this.devMode) {
      this.logger.warn('🧪 AI_DEV_MODE enabled - Using mock provider for testing');
    }
  }

  private isProviderConfigured(name: AIProviderNameWithMock): boolean {
    // Mock provider always available in dev mode
    if (name === 'mock' && this.devMode) {
      return true;
    }

    const provider = this.providers[name] as AIProvider & { isConfigured?: () => boolean };
    if (typeof provider.isConfigured === 'function') {
      return provider.isConfigured();
    }

    const keyPaths: Partial<Record<AIProviderNameWithMock, string[]>> = {
      openai: ['openai.apiKey', 'OPENAI_API_KEY'],
      anthropic: ['anthropic.apiKey', 'ANTHROPIC_API_KEY'],
      gemini: ['gemini.apiKey', 'GEMINI_API_KEY'],
    };

    if (name in keyPaths && name !== 'mock') {
      return isUsableApiKey(resolveApiKey(this.configService, keyPaths[name as AIProviderName]!));
    }

    return false;
  }

  private getRequestedProviders(provider?: string): AIProvider[] {
    // If dev mode, prioritize mock provider
    if (this.devMode && !provider) {
      return [this.mockProvider];
    }

    // If specific provider requested, try it first
    if (provider) {
      const requested = provider.toLowerCase() as AIProviderNameWithMock;
      if (requested === 'mock' && this.devMode) {
        return [this.mockProvider];
      }
      if (requested in this.providers && this.isProviderConfigured(requested)) {
        return [this.providers[requested]];
      }
    }

    // Build ordered list of available providers
    const ordered = [this.getDefaultProvider(), ...this.fallbackProviders.filter((name) => name !== this.getDefaultProvider())];
    const available = ordered
      .filter((name) => this.isProviderConfigured(name))
      .map((name) => this.providers[name]);

    // If no configured providers and dev mode enabled, use mock
    if (!available.length && this.devMode) {
      this.logger.log('Using mock provider - no real providers configured');
      return [this.mockProvider];
    }

    if (!available.length) {
      const configuredList = Object.entries(this.providers)
        .filter(([name]) => name !== 'mock' && this.isProviderConfigured(name as AIProviderNameWithMock))
        .map(([name]) => name)
        .join(', ');

      const message = configuredList
        ? `No configured providers available. Configured: ${configuredList}`
        : 'No AI providers are configured. Set ANTHROPIC_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY in backend/.env, or enable AI_DEV_MODE for testing.';

      throw new ServiceUnavailableException(message);
    }

    return available;
  }

  private getDefaultProvider(): AIProviderName {
    const envProvider =
      this.configService.get<string>('ai.defaultProvider')?.toLowerCase() ||
      this.configService.get<string>('DEFAULT_AI_PROVIDER')?.toLowerCase();

    const candidates: AIProviderName[] = [];
    if (envProvider && envProvider in this.providers && envProvider !== 'mock') {
      candidates.push(envProvider as AIProviderName);
    }
    candidates.push(DEFAULT_AI_PROVIDER, ...this.fallbackProviders);

    const configured = candidates.find((name) => this.isProviderConfigured(name));
    return configured || DEFAULT_AI_PROVIDER;
  }

  private async executeWithFallback<T>(
    intent: string,
    providerNames: string | undefined,
    handler: (provider: AIProvider) => Promise<T>,
  ): Promise<T> {
    const providers = this.getRequestedProviders(providerNames);
    const errors: any[] = [];

    for (const provider of providers) {
      const start = Date.now();
      try {
        this.logger.log(`Attempting ${intent} with provider=${provider.providerName}`);
        const result = await this.executeWithRetries(provider, handler);
        const duration = Date.now() - start;
        this.logger.log(`Successfully completed ${intent} with ${provider.providerName} in ${duration}ms`);
        return result;
      } catch (error) {
        const message = error?.message || String(error);
        this.logger.warn(`Failed ${intent} with ${provider.providerName}: ${message}`);
        errors.push({ provider: provider.providerName, message });
      }
    }

    const attemptedProviders = providers.map((p) => p.providerName).join(', ');
    const errorMessage = `AI request failed (${intent}). Attempted: ${attemptedProviders}. ${errors.length > 0 ? 'Configure valid API keys or enable AI_DEV_MODE for testing.' : 'No providers available.'}`;
    this.logger.error(errorMessage, JSON.stringify(errors));
    throw new ServiceUnavailableException(errorMessage);
  }

  private async executeWithRetries<T>(provider: AIProvider, handler: (provider: AIProvider) => Promise<T>): Promise<T> {
    const maxRetries = 2;
    let attempt = 0;
    let lastError: any;

    while (attempt < maxRetries) {
      try {
        return await handler(provider);
      } catch (error) {
        lastError = error;
        attempt += 1;
        const message = error?.message || String(error);
        if (attempt < maxRetries) {
          this.logger.warn(`Attempt ${attempt}/${maxRetries} failed for ${provider.providerName}: ${message}. Retrying...`);
          await new Promise((resolve) => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
        } else {
          this.logger.warn(`All retry attempts exhausted for ${provider.providerName}: ${message}`);
        }
      }
    }

    throw lastError;
  }

  async generateResume(dto: GenerateResumeDto, options?: { provider?: string; preferredModel?: string; shouldStream?: boolean }): Promise<AiResponse> {
    return this.executeWithFallback('generateResume', options?.provider, (provider) =>
      provider.generateResume(dto, {
        providerName: options?.provider,
        preferredModel: options?.preferredModel,
        shouldStream: options?.shouldStream,
      }),
    );
  }

  async improveResume(input: any, options?: { provider?: string }): Promise<ImproveResumeResult> {
    return this.executeWithFallback('improveResume', options?.provider, (provider) =>
      provider.improveResume(input, { providerName: options?.provider }),
    );
  }

  async generateSummary(input: any, options?: { provider?: string }): Promise<SummaryResult> {
    return this.executeWithFallback('generateSummary', options?.provider, (provider) =>
      provider.generateSummary(input, { providerName: options?.provider }),
    );
  }

  async optimizeSection(dto: OptimizeSectionDto, options?: { provider?: string }): Promise<AiSectionResult> {
    return this.executeWithFallback('optimizeSection', options?.provider, (provider) =>
      provider.optimizeSection(dto, { providerName: options?.provider }),
    );
  }

  async calculateAtsScore(dto: AtsScoreDto, options?: { provider?: string }): Promise<AtsScoreResult> {
    return this.executeWithFallback('calculateAtsScore', options?.provider, (provider) =>
      provider.calculateAtsScore(dto, { providerName: options?.provider }),
    );
  }

  async generateCoverLetter(dto: CoverLetterDto, options?: { provider?: string }): Promise<CoverLetterResult> {
    return this.executeWithFallback('generateCoverLetter', options?.provider, (provider) =>
      provider.generateCoverLetter(dto, { providerName: options?.provider }),
    );
  }

  async improveGrammar(text: string, options?: { provider?: string }): Promise<GrammarResult> {
    return this.executeWithFallback('improveGrammar', options?.provider, (provider) =>
      provider.improveGrammar(text, { providerName: options?.provider }),
    );
  }

  async suggestKeywords(data: { jobTitle: string; skills: string[] }, options?: { provider?: string }): Promise<KeywordSuggestionResult> {
    return this.executeWithFallback('suggestKeywords', options?.provider, (provider) =>
      provider.suggestKeywords(data, { providerName: options?.provider }),
    );
  }

  async parseResumeText(rawText: string, options?: { provider?: string }): Promise<AiResponse> {
    const dto = {
      prompt: `Parse and structure the following resume text into professional resume sections. Preserve factual details only.\n\n${rawText}`,
      jobTitle: 'Imported Role',
      experienceLevel: 'mid',
      skills: [],
      industry: 'General',
      careerSummary: rawText.slice(0, 4000),
      achievements: [],
      targetRole: 'Professional',
    } as GenerateResumeDto;

    return this.generateResume(dto, options);
  }

  getHealthStatus(): { devMode: boolean; configuredProviders: AIProviderNameWithMock[] } {
    const configured: AIProviderNameWithMock[] = [];
    for (const name of Object.keys(this.providers) as AIProviderNameWithMock[]) {
      if (this.isProviderConfigured(name)) {
        configured.push(name);
      }
    }
    return { devMode: this.devMode, configuredProviders: configured };
  }
}
