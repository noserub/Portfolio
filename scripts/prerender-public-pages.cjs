const { renderMarkdown } = require('./prerender-case-study.cjs');
const { DEFAULT_AUTHOR, HOME_DESCRIPTION, WRITING_INDEX_DESCRIPTION } = require('./seo-defaults.cjs');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function webUrl(value) {
  const url = typeof value === 'string' ? value.trim() : '';
  return /^(?:https?:\/\/[^\s]+|\/(?!\/)[^\s\\]*)$/i.test(url) ? url : '';
}

function link(href, title) {
  const url = webUrl(href);
  return url ? `<a href="${escapeHtml(url)}">${escapeHtml(title)}</a>` : '';
}

function list(items) {
  const entries = items.filter(Boolean);
  return entries.length ? `<ul>${entries.map((item) => `<li>${item}</li>`).join('')}</ul>` : '';
}

function paragraph(text) {
  return text ? `<p>${escapeHtml(text)}</p>` : '';
}

function section(title, body) {
  return body ? `<section><h2>${escapeHtml(title)}</h2>${body}</section>` : '';
}

function entryList(entries) {
  return list(entries.map(({ path, title, description }) => link(path, title) + paragraph(description)));
}

function homeBody(profile, projectEntries, pages) {
  const payload = profile?.hero_text;
  const hero = payload?.hero ?? payload;
  const bios = Array.isArray(hero?.bioDocument?.paragraphs) ? hero.bioDocument.paragraphs : [];
  const bio = bios.map((item) => paragraph(
    Array.isArray(item?.runs) ? item.runs.map((run) => run?.text).join('') : '',
  )).join('');
  const stats = (Array.isArray(payload?.stats) ? payload.stats : [])
    .filter((stat) => stat && stat.visible !== false)
    .map(({ value, label }) => escapeHtml([value, label].filter(Boolean).join(' ')));
  const work = Array.isArray(payload?.workSections)
    ? payload.workSections.filter((item) => item && item.visible !== false).map((item) => {
      const entries = (Array.isArray(item.projectIds) ? item.projectIds : [])
        .map((id) => projectEntries.find((entry) => entry.id === id)).filter(Boolean);
      return entries.length ? section(item.label || 'Work', entryList(entries)) : '';
    }).join('')
    : section('Case studies', entryList(projectEntries));
  return (bio || paragraph(hero?.description || HOME_DESCRIPTION)) +
    list(stats) + work +
    list(pages.map(({ path, title }) => link(path, title)));
}

function aboutBody(profile = {}) {
  const sections = {
    superPowers: ['super_powers', 'Super powers'],
    highlights: ['highlights', 'Highlights'],
    leadership: ['leadership_items', 'Leadership'],
    expertise: ['expertise_items', 'Expertise'],
    howIUseAI: ['how_i_use_ai_items', 'How I use AI'],
    process: ['process_items', 'Process'],
    certifications: ['certifications_items', 'Certifications'],
    tools: ['tools_categories', 'Tools'],
  };
  const titleFields = {
    superPowers: 'super_powers', highlights: 'highlights', leadership: 'leadership', expertise: 'expertise',
    howIUseAI: 'how_i_use_ai', process: 'process', certifications: 'certifications', tools: 'tools',
  };
  const ordered = Array.isArray(profile.section_order) ? profile.section_order : Object.keys(sections);
  const groups = ordered.map((key) => {
    const config = Object.hasOwn(sections, key) && sections[key];
    if (!config) return '';
    const [field, fallbackTitle] = config;
    const entries = Array.isArray(profile[field]) ? profile[field] : [];
    const content = list(entries.map((item) => {
      if (typeof item === 'string') return escapeHtml(item);
      if (!item || typeof item !== 'object' || item.visible === false) return '';
      const title = item.title || item.category;
      const details = [item.text, item.org, ...(Array.isArray(item.items) ? item.items : []),
        ...(Array.isArray(item.tools) ? item.tools.map((tool) => typeof tool === 'string' ? tool : tool.name) : [])]
        .filter((value) => typeof value === 'string' && value);
      return (title ? `<strong>${escapeHtml(title)}</strong>` : '') +
        details.map(paragraph).join('');
    }));
    return section(profile[`${titleFields[key]}_title`] || fallbackTitle,
      (key === 'process' ? paragraph(profile.process_subheading) : '') + content);
  }).join('');
  return [profile.about_hero_lead, profile.bio_paragraph_1, profile.bio_paragraph_2]
    .filter(Boolean).map(paragraph).join('') + groups + link(profile.resume_url, 'Résumé');
}

function writingBody(blocks, targets) {
  return (Array.isArray(blocks) ? blocks : []).filter((block) => block?.visible === true).map((block) => {
    switch (block.type) {
      case 'prose': return renderMarkdown(block.content);
      case 'pull_quote':
        return block.text ? `<blockquote>${paragraph(block.text)}${block.attribution ? `<cite>${escapeHtml(block.attribution)}</cite>` : ''}</blockquote>` : '';
      case 'figure': {
        const image = webUrl(block.url);
        if (!image) return '';
        const caption = block.caption ? `<figcaption>${escapeHtml(block.caption)}</figcaption>` : '';
        return `<figure><img src="${escapeHtml(image)}" alt="${escapeHtml(block.alt)}" loading="lazy">${caption}</figure>`;
      }
      case 'related': {
        const target = targets.find((item) => item.id === block.targetId &&
          item.path.startsWith(block.linkType === 'post' ? '/writing/' : '/project/'));
        return target ? `<p>${link(target.path, block.label || target.title)}</p>` : '';
      }
      default: return '';
    }
  }).join('\n');
}

function publicPageRoutes(profile, visibility, projectEntries, writingEntries) {
  const page = (path, title, prerenderedBody, noindex = false) => ({
    path, title, prerenderedBody: noindex ? undefined : prerenderedBody,
    noindex, priority: path === '/' ? '1.0' : '0.8', changefreq: 'monthly',
  });
  const siteEmail = process.env.VITE_PUBLIC_CONTACT_EMAIL || process.env.VITE_SITE_OWNER_SIGNIN_EMAIL;
  const email = profile?.email || siteEmail;
  const emailLink = typeof email === 'string' && /^[^\s@<>:]+@[^\s@<>:]+$/.test(email)
    ? `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : '';
  const about = aboutBody(profile);
  const designDescription = 'Production components and foundations for the portfolio.';
  const liteBriteDescription = 'An interactive music visualizer. Enable JavaScript to play the demo or load an audio file.';
  const pages = [
    page('/about', profile?.about_hero_headline || `About ${DEFAULT_AUTHOR}`, about, visibility?.about !== true || !about),
    page('/contact', 'Contact', paragraph("Have a question or want to work together? I'd love to hear from you.") +
      list([emailLink, link(profile?.linkedin_url || 'https://www.linkedin.com/in/bureson/', 'LinkedIn'),
        link(profile?.resume_url, 'Résumé')]), visibility?.contact !== true),
    page('/writing', visibility?.writing_index_content?.title || 'Essays & notes',
      paragraph(visibility?.writing_index_content?.lead || WRITING_INDEX_DESCRIPTION) + entryList(writingEntries),
      visibility?.writing !== true),
    {
      ...page('/design-system', 'Design System', paragraph(designDescription) +
        section('Foundations', paragraph('Color, typography, interaction, accessibility, layout, and motion.')) +
        section('Production components', paragraph('Home, About, forms, case study anatomy, and writing.'))),
      description: designDescription,
    },
    {
      ...page('/lite-brite', 'Lite-Brite Groove', paragraph(liteBriteDescription)),
      description: liteBriteDescription,
    },
  ];
  const home = page('/', DEFAULT_AUTHOR, homeBody(profile, projectEntries, pages.filter((entry) => !entry.noindex)));
  return [home, ...pages];
}

module.exports = { publicPageRoutes, writingBody };
