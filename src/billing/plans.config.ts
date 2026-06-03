export interface PlanFeature {
  name: string;
  included: boolean;
  limit?: number | string;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  role: 'free' | 'pro' | 'enterprise';
  pricing: {
    monthly: number;
    yearly: number;
    monthlyPriceId?: string;
    yearlyPriceId?: string;
  };
  features: PlanFeature[];
  limits: {
    resumes: number | 'unlimited';
    downloads: number | 'unlimited';
    aiCalls: number | 'unlimited';
    templates: number | 'all';
    teamMembers?: number;
  };
  popular?: boolean;
  badge?: string;
}

export const PLANS: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    description: 'Get started with basic resume building tools',
    role: 'free',
    pricing: {
      monthly: 0,
      yearly: 0,
    },
    features: [
      { name: 'Resume Builder', included: true },
      { name: 'PDF Export', included: true, limit: '3 downloads' },
      { name: 'AI Generation', included: true, limit: '5 calls' },
      { name: 'Basic Templates', included: true, limit: '3 templates' },
      { name: 'ATS Score', included: false },
      { name: 'Cover Letter AI', included: false },
      { name: 'Premium Templates', included: false },
      { name: 'Unlimited Downloads', included: false },
      { name: 'Version History', included: false },
      { name: 'Public Sharing', included: true },
    ],
    limits: {
      resumes: 3,
      downloads: 3,
      aiCalls: 5,
      templates: 3,
    },
  },
  {
    id: 'pro',
    name: 'Pro',
    description: 'Everything you need to land your dream job',
    role: 'pro',
    pricing: {
      monthly: 12,
      yearly: 99,
    },
    features: [
      { name: 'Resume Builder', included: true },
      { name: 'PDF Export', included: true, limit: 'Unlimited' },
      { name: 'AI Generation', included: true, limit: 'Unlimited' },
      { name: 'All Templates', included: true },
      { name: 'ATS Score', included: true },
      { name: 'Cover Letter AI', included: true },
      { name: 'Premium Templates', included: true },
      { name: 'Unlimited Downloads', included: true },
      { name: 'Version History', included: true, limit: '20 versions' },
      { name: 'Public Sharing', included: true },
    ],
    limits: {
      resumes: 'unlimited',
      downloads: 'unlimited',
      aiCalls: 'unlimited',
      templates: 'all',
    },
    popular: true,
    badge: 'Most Popular',
  },
  {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'Advanced features for teams and organizations',
    role: 'enterprise',
    pricing: {
      monthly: 39,
      yearly: 299,
    },
    features: [
      { name: 'Everything in Pro', included: true },
      { name: 'Team Dashboard', included: true },
      { name: 'Priority Support', included: true },
      { name: 'Custom Branding', included: true },
      { name: 'API Access', included: true },
      { name: 'Advanced Analytics', included: true },
      { name: 'Team Members', included: true, limit: '10 seats' },
      { name: 'Custom Templates', included: true },
      { name: 'Bulk Export', included: true },
      { name: 'Dedicated Manager', included: true },
    ],
    limits: {
      resumes: 'unlimited',
      downloads: 'unlimited',
      aiCalls: 'unlimited',
      templates: 'all',
      teamMembers: 10,
    },
    badge: 'Best Value',
  },
];

export const getPlanById = (planId: string): Plan | undefined => {
  return PLANS.find((p) => p.id === planId);
};

export const getStripePriceId = (
  planId: string,
  interval: 'monthly' | 'yearly',
): string | undefined => {
  const envKey = `STRIPE_${planId.toUpperCase()}_${interval.toUpperCase()}_PRICE_ID`;
  return process.env[envKey];
};

export const getPlanByPriceId = (priceId: string): Plan | undefined => {
  return PLANS.find((p) => {
    return (
      getStripePriceId(p.id, 'monthly') === priceId ||
      getStripePriceId(p.id, 'yearly') === priceId
    );
  });
};
