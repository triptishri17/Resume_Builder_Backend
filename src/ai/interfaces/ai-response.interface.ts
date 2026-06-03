export interface AiSections {
  personal: Record<string, any>;
  summary: string;
  experience: any[];
  education: any[];
  skills: any[];
  projects: any[];
  certifications: any[];
  languages: any[];
  socials: any[];
}

export interface AiMetadata {
  templateSuggestion?: string;
  completionScore?: number;
  [key: string]: any;
}

export interface AiResponse {
  sections: AiSections;
  metadata: AiMetadata;
}

export interface AiSectionResult {
  optimized: string;
  improvements: string[];
}

export interface AtsScoreResult {
  score: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  suggestions: string[];
  breakdown?: Record<string, number>;
}

export interface CoverLetterResult {
  coverLetter: string;
  wordCount: number;
}

export interface GrammarResult {
  corrected: string;
  changes: string[];
}

export interface KeywordSuggestionResult {
  keywords: string[];
  categories: Record<string, string[]>;
}

export interface SummaryResult {
  summary: string;
}

export interface ImproveResumeResult {
  improvedResume: AiResponse;
  notes?: string[];
}

export interface AIRequestOptions {
  requestId?: string;
  preferredModel?: string;
  shouldStream?: boolean;
  timeoutMs?: number;
  providerName?: string;
}
