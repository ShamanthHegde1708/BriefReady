export interface SampleRequestPreset {
  id: string;
  label: string;
  tag: string;
  text: string;
}

export const DEFAULT_SAMPLE_REQUEST =
  'Hi, I need a modern e-commerce website for my clothing brand. It should have a nice design, product pages, a shopping cart, and payment integration. Make it mobile-friendly and finish it ASAP. I will share the logo later.';

export const SAMPLE_REQUEST_PRESETS: SampleRequestPreset[] = [
  {
    id: 'ecommerce',
    label: 'Clothing E-commerce',
    tag: 'Default Example',
    text: DEFAULT_SAMPLE_REQUEST,
  },
  {
    id: 'vague-short',
    label: 'Ultra-Vague Website',
    tag: 'High Ambiguity',
    text: 'Build me a modern website quickly with some nice features. It needs to look professional, be super user-friendly, and stay affordable.',
  },
  {
    id: 'saas-mvp',
    label: 'SaaS Client Portal',
    tag: 'Web App',
    text: 'We want a simple client portal with user login, a dashboard, and PDF invoice downloads. Needs to be easy to use and launched next month. Our team can provide brand colors.',
  },
];
