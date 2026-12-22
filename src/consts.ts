// Place any global data in this file.
// You can import this data from anywhere in your site by using the `import` keyword.

export const SITE_TITLE = 'Milan Praz';
export const SITE_DESCRIPTION =
  'Milan Praz is a software developer in Nepal building fast, scalable web products with Next.js, TypeScript, Node.js and PostgreSQL. Explore projects, work experience and articles.';

/** Shared identity data used for SEO metadata and JSON-LD. Keep it factual. */
export const AUTHOR = {
  name: 'Milan Praz',
  jobTitle: 'Software Developer',
  country: 'Nepal',
  worksFor: 'Beeaver Technology Pvt. Ltd.',
  twitterHandle: '@milanpraz',
  sameAs: [
    'https://github.com/MilanPraz',
    'https://x.com/milanpraz',
    'https://www.linkedin.com/in/milan-praz-a565ba270',
  ],
  knowsAbout: [
    'Full-Stack Development',
    'Next.js',
    'TypeScript',
    'React',
    'Node.js',
    'Golang',
    'PostgreSQL',
    'API Design',
    'CI/CD',
    'DevOps',
  ],
};

export const SITE_LOCALE = 'en_US';

/** Default social share image (1200×630) served from /public. */
export const DEFAULT_OG_IMAGE = {
  src: '/og-default.png',
  width: 1200,
  height: 630,
  alt: 'Milan Praz, Software Developer',
};
