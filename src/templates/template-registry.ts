export interface TemplateDefinition {
  id: string;
  name: string;
  description: string;
  category: 'professional' | 'creative' | 'minimal' | 'ats' | 'executive';
  componentKey: 'modern' | 'ats' | 'minimal' | 'creative' | 'executive';
  isPremium: boolean;
  thumbnail: string;
  defaultTheme: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    font: string;
    spacing: string;
    pageSize: string;
  };
  features: string[];
  tags: string[];
}

export const TEMPLATE_REGISTRY: TemplateDefinition[] = [
  {
    id: 'modern',
    componentKey: 'modern',
    name: 'Modern Professional',
    description: 'Clean, contemporary design with bold typography and subtle color accents. Perfect for tech and business roles.',
    category: 'professional',
    isPremium: false,
    thumbnail: '/thumbnails/modern.png',
    defaultTheme: {
      primaryColor: '#2563eb',
      secondaryColor: '#1e293b',
      accentColor: '#64748b',
      backgroundColor: '#ffffff',
      font: 'Inter',
      spacing: 'normal',
      pageSize: 'A4',
    },
    features: [
      'Clean two-column layout',
      'Bold section headers',
      'Timeline experience view',
      'ATS compatible',
    ],
    tags: ['tech', 'business', 'modern', 'clean'],
  },
  {
    id: 'ats-friendly',
    componentKey: 'ats',
    name: 'ATS Optimized',
    description: 'Single-column, plain-text friendly layout that maximizes ATS parsing accuracy. Best for corporate applications.',
    category: 'ats',
    isPremium: false,
    thumbnail: '/thumbnails/ats-friendly.png',
    defaultTheme: {
      primaryColor: '#1a1a2e',
      secondaryColor: '#16213e',
      accentColor: '#0f3460',
      backgroundColor: '#ffffff',
      font: 'Georgia',
      spacing: 'compact',
      pageSize: 'A4',
    },
    features: [
      'Single-column ATS layout',
      'Plain text compatible',
      'Maximum ATS score',
      'Corporate standard format',
    ],
    tags: ['ats', 'corporate', 'simple', 'plain'],
  },
  {
    id: 'minimal',
    componentKey: 'minimal',
    name: 'Minimal Elegant',
    description: 'Ultra-clean minimalist design with generous whitespace. Ideal for design, consulting, and senior positions.',
    category: 'minimal',
    isPremium: false,
    thumbnail: '/thumbnails/minimal.png',
    defaultTheme: {
      primaryColor: '#111827',
      secondaryColor: '#374151',
      accentColor: '#9ca3af',
      backgroundColor: '#fafafa',
      font: 'Merriweather',
      spacing: 'spacious',
      pageSize: 'A4',
    },
    features: [
      'Minimalist aesthetic',
      'Elegant typography',
      'Generous whitespace',
      'Premium feel',
    ],
    tags: ['minimal', 'elegant', 'consulting', 'senior'],
  },
  {
    id: 'creative',
    componentKey: 'creative',
    name: 'Creative Portfolio',
    description: 'Vibrant, design-forward layout with creative elements. Perfect for designers, marketers, and creatives.',
    category: 'creative',
    isPremium: true,
    thumbnail: '/thumbnails/creative.png',
    defaultTheme: {
      primaryColor: '#7c3aed',
      secondaryColor: '#1e1b4b',
      accentColor: '#a78bfa',
      backgroundColor: '#ffffff',
      font: 'Poppins',
      spacing: 'normal',
      pageSize: 'A4',
    },
    features: [
      'Creative visual design',
      'Color accent sidebar',
      'Portfolio section',
      'Skills progress bars',
      'Premium template',
    ],
    tags: ['creative', 'design', 'marketing', 'portfolio', 'premium'],
  },
  {
    id: 'corporate',
    componentKey: 'executive',
    name: 'Executive Corporate',
    description: 'Authoritative, prestigious design for senior executives and C-suite professionals.',
    category: 'executive',
    isPremium: true,
    thumbnail: '/thumbnails/corporate.png',
    defaultTheme: {
      primaryColor: '#1e3a5f',
      secondaryColor: '#2c5282',
      accentColor: '#c09b40',
      backgroundColor: '#ffffff',
      font: 'Playfair Display',
      spacing: 'spacious',
      pageSize: 'A4',
    },
    features: [
      'Executive style layout',
      'Gold accent details',
      'Leadership sections',
      'Board-ready design',
      'Premium template',
    ],
    tags: ['executive', 'corporate', 'senior', 'leadership', 'premium'],
  },
];
