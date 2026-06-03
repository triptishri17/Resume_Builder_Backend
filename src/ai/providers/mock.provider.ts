import { Injectable } from '@nestjs/common';
import { AIProvider } from '../interfaces/ai-provider.interface';
import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';
import { AiResponse, AiSectionResult, AtsScoreResult, CoverLetterResult, GrammarResult, KeywordSuggestionResult, SummaryResult, ImproveResumeResult, AIRequestOptions } from '../interfaces/ai-response.interface';
import { normalizeResumeResponse } from '../utils/ai-normalizer';

/**
 * Mock AI Provider for development and testing
 * Returns intelligent sample responses without requiring real API keys
 */
@Injectable()
export class MockProvider implements AIProvider {
  readonly providerName = 'mock' as const;

  isConfigured(): boolean {
    return true;
  }

  async generateResume(input: GenerateResumeDto, _options?: AIRequestOptions): Promise<AiResponse> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 300));

    return normalizeResumeResponse({
      sections: {
        personal: {
          fullName: 'John Doe',
          email: 'john@example.com',
          phone: '+1-555-0123',
          location: 'San Francisco, CA',
          linkedIn: 'linkedin.com/in/johndoe',
        },
        summary: `Experienced ${input.jobTitle || 'professional'} with ${input.skills?.length || 5}+ years in ${input.industry || 'the field'}. Proven track record of ${input.achievements?.[0] || 'delivering results'}.`,
        experience: [
          {
            id: '1',
            company: 'Tech Company Inc',
            position: input.targetRole || input.jobTitle || 'Senior Developer',
            startDate: '2022-01-01',
            endDate: 'Present',
            currentlyWorking: true,
            description: 'Led development of high-impact features. Mentored junior developers. Improved system performance by 40%.',
            highlights: input.achievements || ['Delivered key projects on schedule', 'Led team initiatives'],
          },
        ],
        education: [
          {
            id: '1',
            school: 'University Name',
            degree: 'Bachelor of Science',
            field: input.industry || 'Computer Science',
            startDate: '2018-09-01',
            endDate: '2022-05-31',
            grade: '3.8',
          },
        ],
        skills: input.skills || ['Communication', 'Problem Solving', 'Leadership'],
        projects: [],
        certifications: [],
        languages: [],
        socials: [],
      },
      metadata: {
        templateSuggestion: 'modern',
        completionScore: 85,
      },
    });
  }

  async improveResume(input: any, _options?: AIRequestOptions): Promise<ImproveResumeResult> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    return {
      improvedResume: normalizeResumeResponse(input || {}),
      notes: ['Added more action verbs', 'Strengthened impact statements', 'Improved keyword alignment'],
    };
  }

  async generateSummary(input: any, _options?: AIRequestOptions): Promise<SummaryResult> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const jobTitle = input?.jobTitle || 'professional';
    const skills = input?.skills?.slice(0, 3).join(', ') || 'key skills';
    return {
      summary: `Results-driven ${jobTitle} with expertise in ${skills}. Committed to delivering innovative solutions and driving business growth.`,
    };
  }

  async optimizeSection(input: OptimizeSectionDto, _options?: AIRequestOptions): Promise<AiSectionResult> {
    await new Promise((resolve) => setTimeout(resolve, 200));
    const optimized = input.content
      ? input.content
          .split('.')[0]
          .replace(/^led/, 'Spearheaded')
          .replace(/^managed/, 'Orchestrated')
          .replace(/^worked/, 'Engineered') + '. Delivered measurable impact and drove continuous improvement.'
      : 'Enhanced performance and delivered strategic value through innovative approaches.';

    return {
      optimized,
      improvements: [
        'Used stronger action verbs',
        'Added measurable impact',
        'Improved clarity and focus',
        input.jobDescription ? 'Aligned with job requirements' : null,
      ].filter(Boolean) as string[],
    };
  }

  async calculateAtsScore(input: AtsScoreDto, _options?: AIRequestOptions): Promise<AtsScoreResult> {
    await new Promise((resolve) => setTimeout(resolve, 250));
    const jobKeywords = (input.jobDescription || '')
      .toLowerCase()
      .split(/[\s.,;]+/)
      .filter((word) => word.length > 4)
      .slice(0, 10);

    return {
      score: 78,
      matchedKeywords: jobKeywords.slice(0, 5),
      missingKeywords: jobKeywords.slice(5, 8),
      suggestions: [
        'Add more specific technical keywords',
        'Include measurable achievements',
        'Enhance skills section with ATS-friendly formatting',
      ],
      breakdown: {
        format: 85,
        keywords: 72,
        experience: 80,
        education: 75,
      },
    };
  }

  async generateCoverLetter(input: CoverLetterDto, _options?: AIRequestOptions): Promise<CoverLetterResult> {
    await new Promise((resolve) => setTimeout(resolve, 300));
    const coverLetter = `Dear Hiring Manager,

I am writing to express my strong interest in the position at ${input.companyName || 'your company'}. With my background and passion for the industry, I am confident I can make a meaningful contribution to your team.

Throughout my career, I have consistently demonstrated the ability to deliver results and exceed expectations. I am particularly excited about the opportunity to bring my skills and experience to ${input.companyName || 'your organization'}.

Thank you for considering my application. I look forward to discussing how I can contribute to your team's success.

Sincerely,
[Your Name]`;

    return {
      coverLetter,
      wordCount: coverLetter.split(/\s+/).length,
    };
  }

  async improveGrammar(text: string, _options?: AIRequestOptions): Promise<GrammarResult> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    // Simple mock: just return the text with minor adjustments
    const corrected = text
      .replace(/\bi\b/g, 'I')
      .replace(/\byour\b/g, 'your')
      .replace(/  +/g, ' ')
      .trim();

    const changes =
      corrected !== text
        ? [
            'Fixed capitalization',
            'Removed extra spaces',
            'Improved sentence structure',
          ]
        : [];

    return {
      corrected,
      changes,
    };
  }

  async suggestKeywords(input: { jobTitle: string; skills: string[] }, _options?: AIRequestOptions): Promise<KeywordSuggestionResult> {
    await new Promise((resolve) => setTimeout(resolve, 150));
    const baseKeywords = [
      'leadership',
      'project management',
      'strategic planning',
      'communication',
      'problem solving',
    ];
    const technicalKeywords = [
      'cloud computing',
      'data analysis',
      'api development',
      'scalable architecture',
      'agile methodology',
    ];

    return {
      keywords: [...baseKeywords, ...technicalKeywords, ...input.skills].slice(0, 15),
      categories: {
        core: baseKeywords,
        technical: technicalKeywords,
        provided: input.skills,
      },
    };
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
