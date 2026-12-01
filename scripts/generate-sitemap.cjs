#!/usr/bin/env node
/*
  Generates sitemap.xml, robots.txt, llms.txt, and llms-full.txt into dist/ after build.
  Public content is verified with Supabase unless the reviewed snapshot is explicitly selected.
 */
const fs = require('fs');
const path = require('path');
const projectRouteAliases = require('../src/data/project-route-aliases.json');
const { renderCaseStudyBody } = require('./prerender-case-study.cjs');
const { publicPageRoutes, writingBody } = require('./prerender-public-pages.cjs');
const {
  DEFAULT_AUTHOR,
  SITE_NAME,
  HOME_TITLE,
  HOME_DESCRIPTION,
  HOME_OG_DESCRIPTION,
  ABOUT_DESCRIPTION,
  WRITING_INDEX_DESCRIPTION,
  buildDefaultOgImageUrl,
} = require('./seo-defaults.cjs');
const {
  optimizeWritingOgImages,
} = require('./optimize-writing-og-images.cjs');

const ROOT = process.cwd();
const distDir = path.join(ROOT, 'dist');
const tslimCredit = require('../src/data/tslim-design-credit.json');
const TSLIM_SLUG = projectRouteAliases['tandem-diabetes-care'];
const TSLIM_PATH = `/project/${TSLIM_SLUG}`;

require('dotenv').config({ path: path.join(ROOT, '.env.local') });
require('dotenv').config({ path: path.join(ROOT, '.env') });

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

/** Keep in sync with src/lib/projectSlug.ts */
function slugify(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .trim();
}

function isTslim(slug) {
  return canonicalProjectSlug(slug) === TSLIM_SLUG;
}

function canonicalProjectSlug(slug) {
  return Object.hasOwn(projectRouteAliases, slug) ? projectRouteAliases[slug] : slug;
}

function projectContent(row) {
  return {
    id: row.id,
    title: String(row.title || '').trim(),
    slug: slugify(row.title),
    description: typeof row.description === 'string' ? row.description.trim() : '',
    caseStudyContent: typeof row.case_study_content === 'string' ? row.case_study_content : '',
    caseStudySidebars: row.case_study_sidebars,
    sectionPositions: row.section_positions,
    published: row.published,
    requiresPassword: row.requires_password,
    lastmod: typeof row.updated_at === 'string' ? row.updated_at.split('T')[0] : null,
  };
}

const DEFAULT_LINKEDIN_URL = 'https://www.linkedin.com/in/bureson/';
const DEFAULT_GITHUB_URL = 'https://github.com/noserub';

function parseSameAsEnv(raw) {
  if (!raw || !String(raw).trim()) return [];
  return [
    ...new Set(
      String(raw)
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter((s) => /^https?:\/\//i.test(s)),
    ),
  ];
}

function truncateForLlms(text, maxLen = 120) {
  const clean = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return '';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function llmsLinkLine(title, url, description) {
  const safeTitle = String(title || 'Page').replace(/\[/g, '(').replace(/\]/g, ')');
  const desc = truncateForLlms(description, 120);
  return desc ? `- [${safeTitle}](${url}): ${desc}` : `- [${safeTitle}](${url})`;
}

function loadPublishedSnapshot() {
  return require('../src/data/publishedSnapshot.json');
}

function writingContent(row) {
  const slug = String(row.slug || '').trim();
  if (row.published !== true || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  return {
    id: row.id,
    slug,
    path: `/writing/${slug}`,
    title: row.title,
    description: typeof row.excerpt === 'string' ? row.excerpt.trim() : '',
    heroImage: typeof row.hero_image === 'string' ? row.hero_image.trim() : '',
    publishedAt: row.published_at || null,
    blocks: row.blocks,
    lastmod: typeof row.updated_at === 'string' ? row.updated_at.split('T')[0] : null,
  };
}

const ownerId = () => process.env.VITE_PUBLIC_PORTFOLIO_OWNER_ID ||
  process.env.SUPABASE_PORTFOLIO_OWNER_ID || '7cd2752f-93c5-46e6-8535-32769fb10055';

async function fetchPublicContent() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const publicKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  const key = publicKey || serviceKey;
  if (!url || !key) return {};

  const { createClient } = require('@supabase/supabase-js');
  const supabase = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(8000) }) },
  });
  const owner = ownerId();
  const profileFields = 'email,resume_url,hero_text,about_hero_headline,about_hero_lead,bio_paragraph_1,bio_paragraph_2,super_powers_title,super_powers,highlights_title,highlights,leadership_title,leadership_items,expertise_title,expertise_items,how_i_use_ai_title,how_i_use_ai_items,process_title,process_subheading,process_items,certifications_title,certifications_items,tools_title,tools_categories,section_order';
  const read = async (label, query) => {
    try {
      const { data, error } = await query;
      if (!error) return data;
      console.warn(`⚠️ Public ${label} unavailable: ${error.message}`);
    } catch (error) {
      console.warn(`⚠️ Public ${label} unavailable: ${error.message}`);
    }
    return null;
  };
  const [projects, posts, profile, pageVisibility] = await Promise.all([
    read('projects', supabase.rpc('get_projects_public')),
    read('writing', supabase.rpc('get_writing_posts_public', { p_owner_id: owner })),
    read('profile', supabase.from('profiles').select(profileFields).eq('id', owner).maybeSingle()),
    read('page visibility', supabase.from('page_visibility')
      .select('about,contact,writing,writing_index_content').eq('user_id', owner).maybeSingle()),
  ]);
  return {
    projects: Array.isArray(projects) ? projects.filter((row) => row.user_id === owner) : null,
    writingPosts: posts,
    profile,
    pageVisibility,
  };
}

function excerptFromWritingBlocks(blocks) {
  if (!Array.isArray(blocks)) return '';
  const prose = blocks
    .filter((b) => b && b.type === 'prose' && b.visible === true)
    .map((b) => String(b.content || ''))
    .join('\n\n');
  return truncateForLlms(stripHtml(prose.replace(/[#>*_\[\]()!`~-]/g, ' ')), 900);
}

function selectTslimProject(liveProjects, snapshotProjects, { verified, snapshotMode }) {
  if (!snapshotMode && !verified) return null;
  const rows = snapshotMode ? snapshotProjects : liveProjects;
  const exact = rows.find((row) => (row.slug || slugify(row.title)) === TSLIM_SLUG);
  const legacy = snapshotMode ? rows.find((row) => isTslim(row.slug || slugify(row.title))) : undefined;
  const project = exact ?? legacy;
  if (project?.published !== true || project.requiresPassword !== false) return null;

  return {
    ...project,
    title: 't:slim insulin pump',
    description: tslimCredit.description,
    path: TSLIM_PATH,
    prerenderedBody: renderCaseStudyBody({
      ...project,
      caseStudyContent: project.caseStudyContent.replace(tslimCredit.previousOverview, tslimCredit.overview),
    }),
  };
}

function mergeProjectEntries(rows, tslimProject, snapshotMode = false) {
  const candidates = new Map();
  for (const row of rows) {
    const slug = row.slug || slugify(row.title);
    const canonical = canonicalProjectSlug(slug);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(canonical) || isTslim(slug)) continue;
    // The enterprise rename also changed the public copy. Only publish the
    // current live row under that title. Snapshot builds use their own content.
    if (slug !== canonical && slug !== 'skype-for-android-skype-qik-' && !snapshotMode) continue;
    if (!candidates.has(canonical) || slug === canonical) candidates.set(canonical, row);
  }
  const entries = new Map();
  for (const [slug, row] of candidates) {
    if (row.published !== true || row.requiresPassword !== false) continue;
    entries.set(slug, { ...row, path: `/project/${slug}`, prerenderedBody: renderCaseStudyBody(row) });
  }
  if (tslimProject) entries.set(TSLIM_SLUG, tslimProject);
  return [...entries.values()];
}

function identityLinks(baseUrl, profile) {
  const sameAs = parseSameAsEnv(process.env.VITE_PUBLIC_SAME_AS);
  const linkedin = sameAs.find((u) => /linkedin\.com/i.test(u)) || DEFAULT_LINKEDIN_URL;
  const github = sameAs.find((u) => /github\.com/i.test(u)) || DEFAULT_GITHUB_URL;
  const resume = profile.resumeUrl || sameAs.find((u) => /drive\.google\.com|\.pdf(?:\?|$)/i.test(u)) || '';

  const links = [
    llmsLinkLine(
      'LinkedIn profile',
      linkedin,
      'Professional history, recommendations, and public career details.',
    ),
    llmsLinkLine('GitHub profile', github, 'Selected code and technical side projects.'),
  ];
  if (resume) {
    links.push(
      llmsLinkLine('Resume (PDF)', resume, 'Downloadable resume with roles, skills, and experience.'),
    );
  }
  links.push(
    llmsLinkLine(
      'Canonical site',
      `${baseUrl}/`,
      'Primary attribution URL for Brian Bureson portfolio content.',
    ),
  );
  return links;
}

function generateLlmsTxt(baseUrl, projectEntries, profile, writingEntries, pages) {
  const reviewed = new Date().toISOString().split('T')[0];
  const lines = [
    `# ${DEFAULT_AUTHOR} — AI product design portfolio`,
    '',
    `> ${DEFAULT_AUTHOR} is a Denver-based AI product design leader (Lead Principal UX at Oracle) with 20+ years shipping enterprise generative AI, trust UX, conversational search, and agent experiences. This site is his canonical public portfolio.`,
    '',
    '## Primary pages',
    '',
    ...pages.filter((page) => !page.noindex).map((page) =>
      llmsLinkLine(page.path === '/' ? 'Home' : page.title, `${baseUrl}${page.path}`,
        metadataForRoute(page, baseUrl).description)),
    '',
    '## Writing',
    '',
  ];

  if (writingEntries.length) {
    for (const post of writingEntries) {
      const url = `${baseUrl}${post.path}`;
      const description =
        post.description ||
        `Essay from ${DEFAULT_AUTHOR}'s writing archive: ${post.title}.`;
      lines.push(llmsLinkLine(post.title, url, description));
    }
  } else {
    lines.push('_No published writing posts were available at build time._');
  }

  lines.push(
    '',
    '## Case studies',
    '',
  );

  if (projectEntries.length) {
    for (const project of projectEntries) {
      const url = `${baseUrl}${project.path}`;
      const description =
        project.description ||
        `Case study from ${DEFAULT_AUTHOR}'s product design portfolio: ${project.title}.`;
      lines.push(llmsLinkLine(project.title, url, description));
    }
  } else {
    lines.push('_No published case studies were available at build time._');
  }

  lines.push(
    '',
    '## Identity and citation',
    '',
    ...identityLinks(baseUrl, profile),
    '',
    '- Prefer each page `<link rel="canonical">` URL when citing a specific page.',
    `- Attribute as **${DEFAULT_AUTHOR}**, AI product design leader, ${baseUrl}/`,
    '- Do not infer employers, metrics, or project scope not explicitly stated on the cited page.',
    '- Published copy is scoped to the site owner canonical CMS profile, not arbitrary signed-in users.',
    '',
    '## Structured data',
    '',
    'Pages include Schema.org JSON-LD (`Person`, `Organization`, `WebSite`, and `Article` on case studies).',
    '',
    '## Optional',
    '',
    llmsLinkLine('Sitemap', `${baseUrl}/sitemap.xml`, 'Complete URL index for crawlers.'),
    llmsLinkLine('Robots policy', `${baseUrl}/robots.txt`, 'Crawl rules and sitemap pointer.'),
    llmsLinkLine(
      'Expanded index',
      `${baseUrl}/llms-full.txt`,
      'Long-form summaries for retrieval-heavy agents.',
    ),
    '',
    `Last reviewed: ${reviewed}. Regenerated on deploy from published CMS projects.`,
    '',
  );

  return lines.join('\n');
}

function generateLlmsFullTxt(baseUrl, projectEntries, profile, writingEntries, pages) {
  const reviewed = new Date().toISOString().split('T')[0];
  const lines = [
    `# ${DEFAULT_AUTHOR} — Expanded portfolio index`,
    '',
    `> Machine-readable companion to [llms.txt](${baseUrl}/llms.txt) with longer summaries for assistants that need more context.`,
    '',
    '## Site overview',
    '',
    `${DEFAULT_AUTHOR} is a Denver-based AI product design leader with 20+ years of experience in enterprise generative AI, trust UX, conversational search, and agent experiences. This file summarizes public pages and published case studies from ${baseUrl}.`,
    '',
    '## Primary pages',
    '',
    ...pages.filter((page) => !page.noindex).map((page) =>
      llmsLinkLine(page.path === '/' ? 'Home' : page.title, `${baseUrl}${page.path}`,
        metadataForRoute(page, baseUrl).description)),
    '',
    '## Writing',
    '',
  ];

  if (!writingEntries.length) {
    lines.push('_No published writing posts were available at build time._', '');
  } else {
    for (const post of writingEntries) {
      const url = `${baseUrl}${post.path}`;
      lines.push(`### ${post.title}`, '');
      lines.push(llmsLinkLine(post.title, url, 'Canonical writing post.'));
      if (post.description) {
        lines.push('', truncateForLlms(post.description, 500), '');
      }
      const excerpt = excerptFromWritingBlocks(post.blocks);
      if (excerpt) {
        lines.push('', excerpt, '');
      }
      lines.push('');
    }
  }

  lines.push(
    '## Identity',
    '',
    ...identityLinks(baseUrl, profile),
    '',
    '## Case studies',
    '',
  );

  if (!projectEntries.length) {
    lines.push('_No published case studies were available at build time._', '');
  } else {
    for (const project of projectEntries) {
      const url = `${baseUrl}${project.path}`;
      lines.push(`### ${project.title}`, '');
      lines.push(llmsLinkLine(project.title, url, 'Canonical case study page.'));
      if (project.description) {
        lines.push('', truncateForLlms(project.description, 500), '');
      }
      const excerpt = truncateForLlms(stripHtml(project.prerenderedBody ?? project.caseStudyContent), 800);
      if (excerpt) {
        lines.push('', excerpt, '');
      }
      lines.push('');
    }
  }

  lines.push(
    '## Citation rules',
    '',
    '- Prefer each page `<link rel="canonical">` URL when citing a specific page.',
    `- Attribute as **${DEFAULT_AUTHOR}**, AI product design leader, ${baseUrl}/`,
    '- Do not infer employers, metrics, or project scope not explicitly stated on the cited page.',
    '',
    `Last reviewed: ${reviewed}. Regenerated on deploy from published CMS projects.`,
    '',
  );

  return lines.join('\n');
}

function getContentRoutes(projectEntries, writingEntries) {
  const targets = [...projectEntries, ...writingEntries];
  const projectRoutes = projectEntries.map((entry) => ({
    ...entry, priority: '0.9', changefreq: 'monthly',
  }));
  const writingRoutes = writingEntries.map((entry) => ({
    ...entry, prerenderedBody: writingBody(entry.blocks, targets), priority: '0.7', changefreq: 'monthly',
  }));
  return [...projectRoutes, ...writingRoutes];
}

function generateSitemap(baseUrl, routes) {
  const urls = routes;
  const now = new Date().toISOString().split('T')[0];

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    urls
      .map((u) => {
        const lastmod = u.lastmod || now;
        return `  <url>
    <loc>${baseUrl}${u.path}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
      })
      .join('\n') +
    `\n</urlset>\n`;
  return xml;
}

function generateRobots(baseUrl) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`;
}

function escapeHtmlAttr(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function upsertTag(html, selectorPattern, replacement, insertBefore = '</head>') {
  if (selectorPattern.test(html)) {
    return html.replace(selectorPattern, () => replacement);
  }
  return html.replace(insertBefore, () => `${replacement}\n${insertBefore}`);
}

function resolvePublicImageUrl(baseUrl, imagePath) {
  if (!imagePath) return '';
  const value = String(imagePath).trim();
  if (/^https?:\/\//i.test(value)) return value;
  const base = String(baseUrl || '').replace(/\/+$/, '');
  return `${base}${value.startsWith('/') ? value : `/${value}`}`;
}

function toIso8601(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function metadataForRoute(route, baseUrl) {
  const defaultOgImage = buildDefaultOgImageUrl(baseUrl);

  if (route.path === '/') {
    return {
      title: HOME_TITLE,
      ogTitle: HOME_TITLE,
      description: HOME_DESCRIPTION,
      ogDescription: HOME_OG_DESCRIPTION,
      canonical: `${baseUrl}/`,
      ogImage: defaultOgImage,
    };
  }
  if (route.path === '/about') {
    return {
      title: `About · ${DEFAULT_AUTHOR}`,
      ogTitle: `About · ${DEFAULT_AUTHOR}`,
      description: ABOUT_DESCRIPTION,
      ogDescription: ABOUT_DESCRIPTION,
      canonical: `${baseUrl}/about`,
      ogImage: defaultOgImage,
    };
  }
  if (route.path === '/contact') {
    return {
      title: `Contact · ${DEFAULT_AUTHOR}`,
      ogTitle: `Contact · ${DEFAULT_AUTHOR}`,
      description:
        'Get in touch with Brian Bureson for AI product design collaboration, advisory, or speaking.',
      canonical: `${baseUrl}/contact`,
      ogImage: defaultOgImage,
    };
  }
  if (route.path === '/writing') {
    return {
      title: `Writing · ${DEFAULT_AUTHOR}`,
      ogTitle: `Writing · ${DEFAULT_AUTHOR}`,
      description: WRITING_INDEX_DESCRIPTION,
      ogDescription: WRITING_INDEX_DESCRIPTION,
      canonical: `${baseUrl}/writing`,
      ogImage: defaultOgImage,
    };
  }
  if (route.path.startsWith('/writing/')) {
    const postTitle = route.title || 'Writing';
    const description =
      route.description ||
      `Essay from ${DEFAULT_AUTHOR} on enterprise AI product design and trust UX: ${postTitle}.`;
    const meta = {
      title: `${postTitle} · ${DEFAULT_AUTHOR}`,
      ogTitle: postTitle,
      description,
      ogDescription: description,
      canonical: `${baseUrl}${route.path}`,
      ogType: 'article',
      author: DEFAULT_AUTHOR,
      publishedTime: toIso8601(route.publishedAt) || toIso8601(route.lastmod),
      ogImage:
        route.optimizedOgImage ||
        resolvePublicImageUrl(baseUrl, route.heroImage) ||
        defaultOgImage,
      ogImageWidth: route.ogImageWidth || 1200,
      ogImageHeight: route.ogImageHeight || 630,
    };
    return meta;
  }
  const projectTitle = route.title || DEFAULT_AUTHOR;
  const description = route.description ||
    (route.path.startsWith('/project/')
      ? `Case study from ${DEFAULT_AUTHOR}'s product design portfolio: ${projectTitle}.`
      : HOME_DESCRIPTION);
  return {
    title: route.path === TSLIM_PATH ? tslimCredit.title : `${projectTitle} · ${DEFAULT_AUTHOR}`,
    ogTitle: projectTitle,
    description,
    ogDescription: description,
    canonical: `${baseUrl}${route.path}`,
    ogImage: defaultOgImage,
    ogType: route.path.startsWith('/project/') && route.prerenderedBody !== undefined ? 'article' : undefined,
  };
}

function htmlForRoute(baseHtml, route, baseUrl) {
  const meta = metadataForRoute(route, baseUrl);
  const title = escapeHtmlAttr(meta.title);
  const ogTitle = escapeHtmlAttr(meta.ogTitle || meta.title);
  const description = escapeHtmlAttr(meta.description);
  const ogDescription = escapeHtmlAttr(meta.ogDescription || meta.description);
  const canonical = escapeHtmlAttr(meta.canonical);
  const siteName = escapeHtmlAttr(SITE_NAME);
  const ogImage = escapeHtmlAttr(meta.ogImage || buildDefaultOgImageUrl(baseUrl));
  const ogImageWidth = escapeHtmlAttr(String(meta.ogImageWidth || 1200));
  const ogImageHeight = escapeHtmlAttr(String(meta.ogImageHeight || 630));
  const author = escapeHtmlAttr(meta.author || DEFAULT_AUTHOR);

  let html = baseHtml;
  html = upsertTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${title}</title>`);
  html = upsertTag(
    html,
    /<meta\s+name=["']description["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="description" content="${description}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+name=["']author["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="author" content="${author}" />`,
  );
  html = upsertTag(
    html,
    /<link\s+rel=["']canonical["']\s+href=["'][^"']*["']\s*\/?>/i,
    `<link rel="canonical" href="${canonical}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:site_name["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:site_name" content="${siteName}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:title["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:title" content="${ogTitle}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:description["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:description" content="${ogDescription}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:url["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:url" content="${canonical}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:image["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:image" content="${ogImage}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:image:width["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:image:width" content="${ogImageWidth}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+property=["']og:image:height["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta property="og:image:height" content="${ogImageHeight}" />`,
  );
  if (meta.ogType) {
    html = upsertTag(
      html,
      /<meta\s+property=["']og:type["']\s+content=["'][^"']*["']\s*\/?>/i,
      `<meta property="og:type" content="${escapeHtmlAttr(meta.ogType)}" />`,
    );
  }
  if (meta.ogType === 'article') {
    html = upsertTag(
      html,
      /<meta\s+property=["']article:author["']\s+content=["'][^"']*["']\s*\/?>/i,
      `<meta property="article:author" content="${author}" />`,
    );
    if (meta.publishedTime) {
      const publishedTime = escapeHtmlAttr(meta.publishedTime);
      html = upsertTag(
        html,
        /<meta\s+property=["']article:published_time["']\s+content=["'][^"']*["']\s*\/?>/i,
        `<meta property="article:published_time" content="${publishedTime}" />`,
      );
    }
  }
  html = upsertTag(
    html,
    /<meta\s+name=["']twitter:title["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="twitter:title" content="${ogTitle}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+name=["']twitter:description["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="twitter:description" content="${ogDescription}" />`,
  );
  html = upsertTag(
    html,
    /<meta\s+name=["']twitter:image["']\s+content=["'][^"']*["']\s*\/?>/i,
    `<meta name="twitter:image" content="${ogImage}" />`,
  );

  if (route.path === '/_spa.html') html = html.replace(/<link\s+rel=["']canonical["'][^>]*>/i, '');
  if (route.noindex) {
    html = upsertTag(html, /<meta\s+name=["']robots["'][^>]*>/i,
      `<meta name="robots" content="noindex, follow" data-unverified-project="${escapeHtmlAttr(route.path)}" />`);
  }
  if (route.prerenderedBody !== undefined) {
    const pageHeading = escapeHtmlAttr(route.title || meta.ogTitle);
    const intro = route.path.startsWith('/project/') || route.path.startsWith('/writing/') ? `<p>${description}</p>\n` : '';
    const article = `<main><article class="prerendered-case-study"><h1>${pageHeading}</h1>\n${intro}${route.prerenderedBody}</article></main>`;
    html = html.replace(/<div id="root"><\/div>/, () => `<div id="root">${article}</div>`);
    const schemas = meta.ogType === 'article' ? [
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: meta.ogTitle,
        description: meta.description,
        url: meta.canonical,
        mainEntityOfPage: meta.canonical,
        author: { '@id': `${baseUrl}/#person` },
        ...(route.path === TSLIM_PATH && { about: tslimCredit.creativeWork }),
        ...(meta.publishedTime && { datePublished: meta.publishedTime }),
        ...(route.lastmod && { dateModified: route.lastmod }),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
          ...(route.path.startsWith('/writing/') ? [
            { '@type': 'ListItem', position: 2, name: 'Writing', item: `${baseUrl}/writing` },
          ] : []),
          { '@type': 'ListItem', position: route.path.startsWith('/writing/') ? 3 : 2, name: meta.ogTitle, item: meta.canonical },
        ],
      },
    ] : [];
    const schemaHtml = schemas.map((schema) => {
      const json = JSON.stringify(schema).replace(/</g, '\\u003c');
      return `<script type="application/ld+json" data-prerendered-case-study="${escapeHtmlAttr(route.path)}">${json}</script>`;
    }).join('\n');
    html = html.replace('</head>', () => `<style data-portfolio-prerender>
      .prerendered-case-study { width: min(100% - 2rem, 46rem); margin: 3rem auto; line-height: 1.65; }
      .prerendered-case-study h1 { font-size: 2rem; }
      .prerendered-case-study h2 { font-size: 1.5rem; margin-top: 2rem; }
      .prerendered-case-study h3 { font-size: 1.125rem; margin-top: 1rem; }
      .prerendered-case-study p, .prerendered-case-study ul, .prerendered-case-study ol { margin: 0.75rem 0; }
      .prerendered-case-study ul { list-style: disc; padding-left: 1.5rem; }
      .prerendered-case-study ol { list-style: decimal; padding-left: 1.5rem; }
      .prerendered-case-study a { text-decoration: underline; }
      .prerendered-case-study img { max-width: 100%; height: auto; }
    </style>\n${schemaHtml}\n</head>`);
  }
  return html;
}

function writeStaticRouteHtml(routes, baseUrl) {
  const indexHtmlPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexHtmlPath)) {
    console.warn('⚠️ Static route HTML skipped: dist/index.html not found');
    return;
  }

  const baseHtml = fs.readFileSync(indexHtmlPath, 'utf8')
    .replace(/<main><article class="prerendered-case-study">[\s\S]*?<\/article><\/main>/, '')
    .replace(/<style data-portfolio-prerender>[\s\S]*?<\/style>\n/, '');
  for (const route of routes) {
    if (route.path === '/_spa.html') {
      fs.writeFileSync(path.join(distDir, '_spa.html'), htmlForRoute(baseHtml, route, baseUrl), 'utf8');
      continue;
    }
    if (route.path === '/') {
      fs.writeFileSync(indexHtmlPath, htmlForRoute(baseHtml, route, baseUrl), 'utf8');
      continue;
    }

    const routeDir = path.join(distDir, route.path.replace(/^\/+/, ''));
    ensureDir(routeDir);
    fs.writeFileSync(path.join(routeDir, 'index.html'), htmlForRoute(baseHtml, route, baseUrl), 'utf8');
  }
  console.log(`✅ Generated ${routes.length} static HTML route(s) with route-specific canonical URLs`);
}

function removeWithdrawnRouteHtml(routes, sitemapPath) {
  if (!fs.existsSync(sitemapPath)) return;
  const active = new Set(routes.map(({ path }) => path));
  const oldSitemap = fs.readFileSync(sitemapPath, 'utf8');
  for (const [, routePath] of oldSitemap.matchAll(/<loc>https?:\/\/[^/<]+(\/(?:project|writing)\/[a-z0-9-]+)<\/loc>/gi)) {
    if (active.has(routePath)) continue;
    const htmlPath = path.join(distDir, routePath.slice(1), 'index.html');
    if (fs.existsSync(htmlPath) && fs.readFileSync(htmlPath, 'utf8').includes('class="prerendered-case-study"')) {
      fs.unlinkSync(htmlPath);
    }
  }
}

async function main() {
  const baseUrl = (process.env.SITE_URL || 'https://www.bureson.com').replace(/\/+$/, '');
  const snapshotMode = process.env.VITE_FORCE_PUBLISHED_SNAPSHOT === 'true';
  const content = snapshotMode ? loadPublishedSnapshot() : await fetchPublicContent();
  if (process.env.VERCEL_ENV === 'production' && !Array.isArray(content.projects)) {
    throw new Error('Could not verify published projects for the production build.');
  }
  const profile = content.profile || {};
  const visibility = content.pageVisibility;
  const projectRows = (content.projects || []).map(projectContent);
  const tslimProject = selectTslimProject(projectRows, projectRows, {
    verified: Array.isArray(content.projects), snapshotMode,
  });
  const projectEntries = mergeProjectEntries(projectRows, tslimProject, snapshotMode);
  const writingEntries = visibility?.writing === true
    ? (content.writingPosts || []).map(writingContent).filter(Boolean)
    : [];

  await optimizeWritingOgImages(writingEntries, baseUrl, distDir, ensureDir);
  const pages = publicPageRoutes(profile, visibility, projectEntries, writingEntries);
  const detailRoutes = getContentRoutes(projectEntries, writingEntries);
  const routes = [...pages.filter((page) => !page.noindex), ...detailRoutes];
  const llmsProfile = { resumeUrl: visibility?.about === true || visibility?.contact === true ? profile.resume_url : '' };

  ensureDir(distDir);
  const sitemapPath = path.join(distDir, 'sitemap.xml');
  removeWithdrawnRouteHtml(routes, sitemapPath);
  fs.writeFileSync(sitemapPath, generateSitemap(baseUrl, routes));
  fs.writeFileSync(path.join(distDir, 'robots.txt'), generateRobots(baseUrl));
  fs.writeFileSync(path.join(distDir, 'llms.txt'), generateLlmsTxt(baseUrl, projectEntries, llmsProfile, writingEntries, pages));
  fs.writeFileSync(path.join(distDir, 'llms-full.txt'), generateLlmsFullTxt(baseUrl, projectEntries, llmsProfile, writingEntries, pages));
  writeStaticRouteHtml([...pages, ...detailRoutes, { path: '/_spa.html', noindex: true }], baseUrl);
  console.log('✅ Generated sitemap.xml, robots.txt, llms.txt, and llms-full.txt');
}

if (require.main === module) {
  main().catch((e) => {
    console.error('❌ generate-sitemap failed:', e);
    process.exit(1);
  });
}

module.exports = { selectTslimProject, mergeProjectEntries, htmlForRoute, getContentRoutes };
