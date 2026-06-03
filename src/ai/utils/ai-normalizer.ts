import { AiResponse } from '../interfaces/ai-response.interface';

export const normalizeResumeResponse = (payload: any): AiResponse => {
  const sections = payload?.sections || payload || {};

  return {
    sections: {
      personal: sections.personal || {},
      summary: sections.summary || '',
      experience: Array.isArray(sections.experience) ? sections.experience : [],
      education: Array.isArray(sections.education) ? sections.education : [],
      skills: Array.isArray(sections.skills) ? sections.skills : [],
      projects: Array.isArray(sections.projects) ? sections.projects : [],
      certifications: Array.isArray(sections.certifications) ? sections.certifications : [],
      languages: Array.isArray(sections.languages) ? sections.languages : [],
      socials: Array.isArray(sections.socials)
        ? sections.socials
        : Array.isArray(sections.social)
        ? sections.social
        : [],
    },
    metadata: {
      templateSuggestion: payload?.metadata?.templateSuggestion || 'modern',
      completionScore: payload?.metadata?.completionScore || 0,
      ...payload?.metadata,
    },
  };
};

export const safeJsonParse = <T = any>(raw: unknown): T => {
  if (raw == null) {
    throw new Error('AI returned empty response');
  }
  if (typeof raw !== 'string') {
    return raw as T;
  }

  const cleaned = raw.replace(/```json|```/gi, '').trim();
  return JSON.parse(cleaned) as T;
};
