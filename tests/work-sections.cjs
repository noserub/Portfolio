const assert = require('node:assert/strict');
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(require('node:os').tmpdir(), `work-sections-${process.pid}.cjs`);
buildSync({ stdin: { contents: `
  export * from './src/lib/workSections';
  export * from './src/lib/homePageContent';
  export { WorkSections } from './src/components/home/WorkSections';
  export { createElement } from 'react';
  export { renderToStaticMarkup } from 'react-dom/server';
`, resolveDir: process.cwd(), loader: 'tsx' }, outfile: file, bundle: true, platform: 'node', format: 'cjs', jsx: 'automatic', define: { 'import.meta.env': '{}' } });
try {
  const m = require(file);
  const projects = [
    { id: 'skype', title: 'Skype', sortOrder: 0, published: true, projectType: 'product-design' },
    { id: 'ask', title: 'Ask Oracle', sortOrder: 1, published: true, projectType: 'product-design', projectLinks: [{ label: 'Live app', href: 'https://example.com', variant: 'primary' }] },
    { id: 'hr', title: 'HR assistant', sortOrder: 2, published: true, projectType: 'product-design' },
    { id: 'tslim', title: 't:slim', sortOrder: 3, published: true, projectType: 'product-design' },
    { id: 'draft', title: 'Draft app', published: false, projectType: 'development' },
    { id: 'mass', title: 'MassRoots', sortOrder: 4, published: true },
  ];
  const seed = m.createInitialWorkSections(projects);
  assert.deepEqual(seed[0].projectIds, ['hr', 'ask', 'tslim', 'draft']);
  assert.deepEqual(seed[1].projectIds, []);
  assert.deepEqual(seed[2].projectIds, ['skype', 'mass']);
  const moved = m.assignWorkProject(seed, 'ask', 'independent');
  assert.equal(moved[0].projectIds.includes('ask'), false);
  assert.deepEqual(moved[1].projectIds, ['ask']);
  const copied = m.assignWorkProject(seed, 'copy', 'featured', 'ask');
  assert.deepEqual(copied[0].projectIds, ['hr', 'ask', 'copy', 'tslim', 'draft']);
  assert.equal(m.removeWorkProject(copied, 'copy')[0].projectIds.includes('copy'), false);
  assert.equal(m.removeWorkSection(seed, 'featured'), seed);
  assert.deepEqual(m.removeWorkSection(seed, 'more', 'independent')[1].projectIds, ['skype', 'mass']);
  const filteredOrder = [{ ...seed[0], projectIds: ['hr', 'draft', 'ask', 'mass', 'tslim'] }];
  assert.deepEqual(m.moveWorkProject(filteredOrder, 'tslim', 'hr')[0].projectIds, ['tslim', 'hr', 'draft', 'ask', 'mass']);
  assert.deepEqual(m.moveWorkProject(seed, 'hr', 'skype'), seed); // cross-section drag has no effect
  const hidden = seed.map(s => ({ ...s, visible: false }));
  assert.deepEqual(m.resolveWorkSections(hidden, projects, null, false), []);
  assert.equal(m.resolveWorkSections(hidden, projects, null, true).length, 3);
  assert.equal(m.resolveWorkSections(seed, projects, null, false).flatMap(g => g.projects).some(p => p.id === 'draft'), false);
  assert.equal(m.resolveWorkSections(seed, projects, 'development', true)[0].projects[0].id, 'draft');
  assert.equal(m.normalizeWorkSections(null), undefined);
  assert.deepEqual(m.normalizeWorkSections([]), []);
  const normalized = m.normalizeWorkSections([{ ...seed[0], projectIds: ['ask', 'ask'] }, { ...seed[1], projectIds: ['ask', 'mass'] }, seed[0]]);
  assert.deepEqual(normalized.map(s => s.projectIds), [['ask'], ['mass']]);
  const legacy = m.parseStoredHomeContent({ greeting: 'Hello' });
  assert.equal(legacy.workSections, undefined);
  assert.equal(Object.hasOwn(m.toPersistedPayload(legacy), 'workSections'), false);
  for (const sections of [seed, hidden, []]) {
    const content = { ...m.createDefaultHomePageContent(), workSections: sections };
    assert.deepEqual(m.parseStoredHomeContent(JSON.stringify(m.toPersistedPayload(content))).workSections, sections);
  }
  const render = (sections, edit, modern = true) => m.renderToStaticMarkup(m.createElement(m.WorkSections, {
    sections, projects: [...projects, { id: 'orphan', title: 'Orphan', published: true }], filter: null,
    isEditMode: edit, modern, onCreate() {}, renderCard: p => m.createElement('a', { href: '/project/' + p.id }, p.title),
  }));
  for (const modern of [true, false]) {
    const html = render(seed, false, modern);
    assert.match(html, /Featured case studies/);
    assert.doesNotMatch(html, /Independent products|Draft app|Orphan|Unassigned/);
    assert.match(html, /work-sections-grid/);
    assert.match(html, /<a href="\/project\/ask">Ask Oracle<\/a><\/div><div[^>]*><div[^>]*><a href="https:\/\/example.com"/);
    assert.doesNotMatch(render(hidden, false, modern), /Ask Oracle|Skype/);
    assert.match(render(hidden, true, modern), /Hidden|Unassigned|Section for/);
    assert.match(render([], true, modern), /Unassigned/);
  }
  console.log('Work section setup, assignment, ordering, visibility, payload compatibility, and both layout rendering checks passed');
} finally { fs.unlinkSync(file); }
