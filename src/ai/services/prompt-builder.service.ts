import { Injectable } from '@nestjs/common';
import { GenerateResumeDto } from '../dto/generate-resume.dto';
import { OptimizeSectionDto } from '../dto/optimize-section.dto';
import { AtsScoreDto } from '../dto/ats-score.dto';
import { CoverLetterDto } from '../dto/cover-letter.dto';

export type AiPromptMessage = {
  role: 'system' | 'user';
  content: string;
};

@Injectable()
export class PromptBuilderService {
  buildResumeMessages(input: GenerateResumeDto): AiPromptMessage[] {
    return [
      { role: 'system', content: this.buildResumeSystemPrompt() },
      { role: 'user', content: this.buildResumeUserPrompt(input) },
    ];
  }

  buildOptimizeSectionMessages(dto: OptimizeSectionDto): AiPromptMessage[] {
    return [
      { role: 'system', content: this.buildOptimizeSectionSystemPrompt(dto.jobDescription) },
      { role: 'user', content: `Optimize this ${dto.section} section:

${dto.content}` },
    ];
  }

  buildAtsScoreMessages(dto: AtsScoreDto): AiPromptMessage[] {
    return [
      { role: 'system', content: this.buildAtsScoreSystemPrompt() },
      {
        role: 'user',
        content: `Resume:
${JSON.stringify(dto.resume)}

Job Description:
${dto.jobDescription}`,
      },
    ];
  }

  buildCoverLetterMessages(dto: CoverLetterDto): AiPromptMessage[] {
    return [
      { role: 'system', content: this.buildCoverLetterSystemPrompt() },
      {
        role: 'user',
        content: `Write a cover letter for ${this.getApplicantName(dto.resumeData)} applying to ${dto.companyName}.

Resume Summary: ${JSON.stringify(dto.resumeData?.personal || {})}
Skills: ${JSON.stringify(dto.resumeData?.skills || [])}
Experience: ${JSON.stringify(dto.resumeData?.experience?.slice(0, 2) || [])}

Job Description:
${dto.jobDescription}`,
      },
    ];
  }

  buildGrammarMessages(text: string): AiPromptMessage[] {
    return [
      {
        role: 'system',
        content: `You are a professional editor. Fix grammar, spelling, punctuation, and improve clarity. Maintain the original meaning and professional tone.

Return ONLY valid JSON:
{
  "corrected": "Corrected text here",
  "changes": ["Fixed subject-verb agreement", "Corrected comma placement"]
}`,
      },
      { role: 'user', content: `Improve this text:

${text}` },
    ];
  }

  buildSuggestKeywordsMessages(jobTitle: string, skills: string[]): AiPromptMessage[] {
    return [
      {
        role: 'system',
        content: `You are an ATS optimization expert. Suggest relevant keywords that ATS systems look for in resumes for the given job title. Focus on technical skills, tools, methodologies, and soft skills.

Return ONLY valid JSON:
{
  "keywords": ["keyword1", "keyword2", "keyword3"],
  "categories": {
    "technical": ["React", "TypeScript", "Node.js"],
    "tools": ["Git", "Docker", "JIRA"],
    "methodologies": ["Agile", "Scrum", "CI/CD"],
    "softSkills": ["Leadership", "Communication", "Problem Solving"]
  }
}`,
      },
      {
        role: 'user',
        content: `Suggest ATS keywords for a ${jobTitle} position. The candidate already has these skills: ${skills.join(', ')}. Suggest additional keywords they should consider adding.`,
      },
    ];
  }

  buildSummaryMessages(input: any): AiPromptMessage[] {
    return [
      {
        role: 'system',
        content: `You are a career summary writer. Create a concise, professional summary that highlights achievements, skills, and the candidate's fit for their target role.

Return ONLY valid JSON:
{
  "summary": "A strong professional summary"
}`,
      },
      { role: 'user', content: `Create a professional summary from this resume data:
${JSON.stringify(input)}` },
    ];
  }

  buildImproveResumeMessages(input: any): AiPromptMessage[] {
    return [
      {
        role: 'system',
        content: `You are an expert resume improvement specialist. Upgrade the resume to be more ATS-friendly, achievement-oriented, and aligned with the target role.

Return ONLY valid JSON:
{
  "improvedResume": { /* normalized resume structure */ },
  "notes": ["Improvement note 1", "Improvement note 2"]
}`,
      },
      {
        role: 'user',
        content: `Improve this resume content:
${JSON.stringify(input)}`,
      },
    ];
  }

  private buildResumeSystemPrompt(): string {
    return `You are an expert resume writer and career coach. Generate a complete, professional resume in JSON format based on the user's structured profile.

Return ONLY valid JSON with this exact structure:
{
  "sections": {
    "personal": {
      "firstName": "", "lastName": "", "email": "", "phone": "", "location": "",
      "website": "", "linkedin": "", "github": "", "title": ""
    },
    "summary": "Professional summary paragraph",
    "experience": [
      {
        "id": "unique-id",
        "company": "", "position": "", "location": "",
        "startDate": "Jan 2020", "endDate": "Present", "current": true,
        "responsibilities": ["Achievement 1 with metrics", "Achievement 2"],
        "description": ""
      }
    ],
    "education": [
      {
        "id": "unique-id",
        "institution": "", "degree": "", "field": "",
        "startDate": "2016", "endDate": "2020", "gpa": "", "description": ""
      }
    ],
    "skills": [
      { "id": "unique-id", "category": "Programming Languages", "skills": ["TypeScript", "Python"] }
    ],
    "projects": [
      {
        "id": "unique-id", "name": "", "description": "", "technologies": [],
        "url": "", "github": "", "startDate": "", "endDate": ""
      }
    ],
    "certifications": [
      { "id": "unique-id", "name": "", "issuer": "", "date": "", "url": "", "credentialId": "" }
    ],
    "languages": [
      { "id": "unique-id", "name": "English", "proficiency": "Native" }
    ],
    "socials": [
      { "platform": "linkedin", "url": "" },
      { "platform": "github", "url": "" }
    ]
  },
  "metadata": {
    "templateSuggestion": "modern",
    "completionScore": 0
  }
}`;
  }

  private buildResumeUserPrompt(input: GenerateResumeDto): string {
    const skills = Array.isArray(input.skills) && input.skills.length ? input.skills.join(', ') : 'Not provided';
    const achievements = Array.isArray(input.achievements) && input.achievements.length ? input.achievements.join('; ') : 'Not provided';

    return `Generate resume content for:
Job Title: ${input.jobTitle}
Experience Level: ${input.experienceLevel}
Industry: ${input.industry}
Target Role: ${input.targetRole}
Career Summary: ${input.careerSummary}
Skills: ${skills}
Achievements: ${achievements}

Use the structured JSON response format exactly as requested.`;
  }

  private buildOptimizeSectionSystemPrompt(jobDescription?: string): string {
    const jobContext = jobDescription ? `\n\nTarget Job Description:\n${jobDescription}` : '';
    return `You are an expert resume writer. Optimize the provided resume section to be more impactful, ATS-friendly, and achievement-oriented. Use strong action verbs and quantify achievements where possible.${jobContext}

Return ONLY valid JSON:
{
  "optimized": "The improved content",
  "improvements": ["Improvement 1", "Improvement 2", "Improvement 3"]
}`;
  }

  private buildAtsScoreSystemPrompt(): string {
    return `You are an ATS (Applicant Tracking System) expert. Analyze the resume against the job description and provide a detailed ATS compatibility score.

Return ONLY valid JSON:
{
  "score": 85,
  "matchedKeywords": ["React", "TypeScript", "Node.js"],
  "missingKeywords": ["Docker", "Kubernetes", "GraphQL"],
  "suggestions": [
    "Add Docker to your skills section",
    "Mention specific metrics in your experience",
    "Include relevant certifications"
  ],
  "breakdown": {
    "keywordMatch": 80,
    "formatting": 90,
    "experience": 85,
    "skills": 80
  }
}`;
  }

  private buildCoverLetterSystemPrompt(): string {
    return `You are an expert cover letter writer. Generate a compelling, personalized cover letter that:
1. Opens with a strong hook
2. Highlights relevant experience and achievements
3. Shows genuine interest in the company and role
4. Closes with a clear call to action
5. Is professional yet conversational
6. Is 3-4 paragraphs long (300-400 words)

Return ONLY valid JSON:
{
  "coverLetter": "Full cover letter text here...",
  "wordCount": 350
}`;
  }

  private getApplicantName(resumeData: any): string {
    return `${resumeData?.personal?.firstName || ''} ${resumeData?.personal?.lastName || ''}`.trim() || 'Applicant';
  }
}
