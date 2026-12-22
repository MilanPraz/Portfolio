import { AUTHOR, SITE_DESCRIPTION, SITE_TITLE } from '@/consts';

type JsonLd = Record<string, unknown>;

/** Absolute URL for a site-relative path, without a trailing slash (except root). */
export function absoluteUrl(path: string, site: URL | undefined): string {
  const url = new URL(path, site);
  if (url.pathname.length > 1) url.pathname = url.pathname.replace(/\/+$/, '');
  return url.href;
}

const personId = (site?: URL) => `${absoluteUrl('/', site)}#person`;
const websiteId = (site?: URL) => `${absoluteUrl('/', site)}#website`;

export function personSchema(site?: URL): JsonLd {
  return {
    '@type': 'Person',
    '@id': personId(site),
    name: AUTHOR.name,
    url: absoluteUrl('/', site),
    jobTitle: AUTHOR.jobTitle,
    worksFor: { '@type': 'Organization', name: AUTHOR.worksFor },
    homeLocation: { '@type': 'Country', name: AUTHOR.country },
    knowsAbout: AUTHOR.knowsAbout,
    sameAs: AUTHOR.sameAs,
  };
}

export function websiteSchema(site?: URL): JsonLd {
  return {
    '@type': 'WebSite',
    '@id': websiteId(site),
    url: absoluteUrl('/', site),
    name: SITE_TITLE,
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
    publisher: { '@id': personId(site) },
  };
}

export function homeSchema(site?: URL): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      websiteSchema(site),
      personSchema(site),
      {
        '@type': 'ProfilePage',
        '@id': `${absoluteUrl('/', site)}#profile`,
        url: absoluteUrl('/', site),
        name: `${AUTHOR.name} | ${AUTHOR.jobTitle}`,
        isPartOf: { '@id': websiteId(site) },
        mainEntity: { '@id': personId(site) },
      },
    ],
  };
}

export function breadcrumbSchema(
  items: { name: string; path: string }[],
  site?: URL
): JsonLd {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path, site),
    })),
  };
}

export function collectionPageSchema(opts: {
  name: string;
  description: string;
  path: string;
  crumbs: { name: string; path: string }[];
  site?: URL;
}): JsonLd {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        url: absoluteUrl(opts.path, opts.site),
        name: opts.name,
        description: opts.description,
        isPartOf: { '@id': websiteId(opts.site) },
        author: { '@id': personId(opts.site) },
      },
      breadcrumbSchema(opts.crumbs, opts.site),
    ],
  };
}

export function blogPostingSchema(opts: {
  title: string;
  description: string;
  path: string;
  pubDate: Date;
  updatedDate?: Date;
  image?: string;
  tags?: string[];
  site?: URL;
}): JsonLd {
  const url = absoluteUrl(opts.path, opts.site);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        headline: opts.title,
        description: opts.description,
        url,
        mainEntityOfPage: url,
        datePublished: opts.pubDate.toISOString(),
        dateModified: (opts.updatedDate ?? opts.pubDate).toISOString(),
        ...(opts.image && { image: opts.image }),
        ...(opts.tags?.length && { keywords: opts.tags.join(', ') }),
        inLanguage: 'en',
        author: { '@type': 'Person', '@id': personId(opts.site), name: AUTHOR.name, url: absoluteUrl('/', opts.site) },
        publisher: { '@id': personId(opts.site) },
        isPartOf: { '@id': websiteId(opts.site) },
      },
      breadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Blog', path: '/blog' },
          { name: opts.title, path: opts.path },
        ],
        opts.site
      ),
    ],
  };
}

export function projectSchema(opts: {
  title: string;
  description: string;
  path: string;
  githubURL?: string;
  liveURL?: string;
  stacks?: string[];
  site?: URL;
}): JsonLd {
  const url = absoluteUrl(opts.path, opts.site);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareSourceCode',
        '@id': `${url}#project`,
        name: opts.title,
        description: opts.description,
        url,
        ...(opts.githubURL && { codeRepository: opts.githubURL }),
        ...(opts.liveURL && { sameAs: opts.liveURL }),
        ...(opts.stacks?.length && { keywords: opts.stacks.join(', ') }),
        author: { '@type': 'Person', '@id': personId(opts.site), name: AUTHOR.name, url: absoluteUrl('/', opts.site) },
      },
      breadcrumbSchema(
        [
          { name: 'Home', path: '/' },
          { name: 'Projects', path: '/projects' },
          { name: opts.title, path: opts.path },
        ],
        opts.site
      ),
    ],
  };
}
