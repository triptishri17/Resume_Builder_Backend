import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';
import { AiResponse, AiSectionResult, AtsScoreResult, CoverLetterResult, GrammarResult, KeywordSuggestionResult, SummaryResult, ImproveResumeResult, AIRequestOptions } from './ai-response.interface';
import { AIProviderName } from '../constants/ai.constants';

export { AIRequestOptions } from './ai-response.interface';

export interface AIProvider {
  providerName: AIProviderName;
  generateResume(input: GenerateResumeDto, options?: AIRequestOptions): Promise<AiResponse>;
  improveResume(input: any, options?: AIRequestOptions): Promise<ImproveResumeResult>;
  generateSummary(input: any, options?: AIRequestOptions): Promise<SummaryResult>;
  optimizeSection(input: OptimizeSectionDto, options?: AIRequestOptions): Promise<AiSectionResult>;
  calculateAtsScore(input: AtsScoreDto, options?: AIRequestOptions): Promise<AtsScoreResult>;
  generateCoverLetter(input: CoverLetterDto, options?: AIRequestOptions): Promise<CoverLetterResult>;
  improveGrammar(text: string, options?: AIRequestOptions): Promise<GrammarResult>;
  suggestKeywords(input: { jobTitle: string; skills: string[] }, options?: AIRequestOptions): Promise<KeywordSuggestionResult>;
}
