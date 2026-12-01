const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { publicPageRoutes } = require('../scripts/prerender-public-pages.cjs');
const { mergeProjectEntries, getContentRoutes, htmlForRoute } = require('../scripts/generate-sitemap.cjs');

const baseUrl = 'https://www.bureson.com';
const template = readFileSync(new URL('../index.html', `file://${__filename}`), 'utf8');
const project = {
  id: 'skype', slug: 'skype-for-android-skype-qik-', title: 'Skype for Android + Skype Qik',
  description: 'Skype project summary', caseStudyContent: '# Overview\nProject paragraphs',
  published: true, requiresPassword: false,
};
const unlocked = mergeProjectEntries([
  project,
  { ...project, id: 'locked', slug: 'locked-project', title: 'Locked project', requiresPassword: true },
  { ...project, id: 'draft', slug: 'draft-project', title: 'Draft project', published: false },
], null);
assert.deepEqual(unlocked.map((item) => item.path), ['/project/skype-for-android-skype-qik']);
assert.deepEqual(mergeProjectEntries([
  project, { ...project, slug: 'skype-for-android-skype-qik', requiresPassword: true },
], null), []);

const workspaceSlug = 'from-conference-demo-to-01-source-grounded-ai-workspace';
const enterprisePath = '/project/enterprise-ai-assistant-for-internal-knowledge-work';
const workspace = { ...project, slug: workspaceSlug };
const redirects = require('../vercel.json').redirects;
assert.equal(redirects.find((rule) => rule.source === '/project/' + workspaceSlug)?.destination, enterprisePath);
assert.equal(mergeProjectEntries([workspace], null, true)[0].path, enterprisePath);
assert.deepEqual(mergeProjectEntries([workspace], null), []);

const post = {
  id: 'essay', slug: 'essay', path: '/writing/essay', title: 'Published essay',
  description: 'Public teaser', blocks: [
    { type: 'prose', content: '# Article heading\nPublic article text', visible: true },
    { type: 'prose', content: 'Hidden block', visible: false },
    { type: 'related', linkType: 'case_study', targetId: 'skype', visible: true },
    { type: 'related', linkType: 'case_study', targetId: 'locked', visible: true },
    { type: 'figure', url: 'javascript:example', alt: 'Invalid figure', visible: true },
  ],
};
const profile = { about_hero_headline: 'About heading', about_hero_lead: 'About body', email: 'contact@example.com' };
const pages = publicPageRoutes(profile, { about: false, contact: true, writing: true }, unlocked, [post]);
assert.deepEqual(pages.filter((page) => page.noindex).map((page) => page.path), ['/about']);
const home = htmlForRoute(template, pages[0], baseUrl);
assert.match(home, /href="\/project\/skype-for-android-skype-qik"/);
assert.doesNotMatch(home, /href="\/about"|Locked project|Draft project/);
assert.match(htmlForRoute(template, pages.find((page) => page.path === '/contact'), baseUrl), /mailto:contact@example.com/);

const hidden = htmlForRoute(template, pages.find((page) => page.path === '/about'), baseUrl);
assert.match(hidden, /name="robots" content="noindex, follow"/);
assert.doesNotMatch(hidden, /About body|class="prerendered-case-study"/);
const shell = htmlForRoute(template, { path: '/_spa.html', noindex: true }, baseUrl);
assert.match(shell, /name="robots" content="noindex, follow"/);
assert.doesNotMatch(shell, /rel="canonical"|<h1>|data-prerendered-case-study/);

const writingRoute = getContentRoutes(unlocked, [post]).find((item) => item.path === post.path);
const essay = htmlForRoute(template, writingRoute, baseUrl);
assert.equal(essay.match(/<h1>/g).length, 1);
assert.match(essay, /<h2>Article heading<\/h2>/);
assert.match(essay, /Public article text/);
assert.match(essay, /href="\/project\/skype-for-android-skype-qik"/);
assert.doesNotMatch(essay, /Hidden block|locked-project|Invalid figure/);
assert.match(essay, /"@type":"Article"/);
console.log('Public pages and posts render safely with verified canonical links');

// Hidden Work sections must also stay out of the static homepage; direct routes remain available.
const sectionProfile = { ...profile, hero_text: { workSections: [
  { id: 'hidden', label: 'Hidden work', visible: false, projectIds: ['skype'] },
  { id: 'empty', label: 'Empty work', visible: true, projectIds: [] },
] } };
const sectionPages = publicPageRoutes(sectionProfile, { about: false, contact: true, writing: true }, unlocked, []);
const sectionHome = htmlForRoute(template, sectionPages[0], baseUrl);
assert.doesNotMatch(sectionHome, /Hidden work|Empty work|href="\/project\/skype-for-android-skype-qik"/);
sectionProfile.hero_text.workSections[0].visible = true;
sectionProfile.hero_text.workSections[0].label = 'Selected products';
const visibleHome = htmlForRoute(template, publicPageRoutes(sectionProfile, {}, unlocked, [])[0], baseUrl);
assert.match(visibleHome, /Selected products/);
assert.match(visibleHome, /href="\/project\/skype-for-android-skype-qik"/);
assert.equal(unlocked[0].path, '/project/skype-for-android-skype-qik');
console.log('Configured Work visibility is respected in static homepage output');
