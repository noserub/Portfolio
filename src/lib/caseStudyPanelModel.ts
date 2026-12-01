/** Stable IDs are stored after headings so existing Markdown remains readable. */
export type ContentPanel = { id: string; title: string; body: string; type?: string };
export type PanelDocument = { prefix: string; panels: ContentPanel[] };
const MARKER = /^<!-- case-study-panel:([a-zA-Z0-9_-]+)(?: type:([a-zA-Z0-9_-]+))? -->\s*$/;
const LEGACY_PANEL_TYPES = new Map([['before and after', 'before-after'], ['key features', 'key-features']]);
const HEADING = /^#\s+(.+?)\s*$/;

export function parsePanelDocument(markdown: string, makeId: () => string): PanelDocument {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const prefix: string[] = [];
  const panels: ContentPanel[] = [];
  let active: { id: string; title: string; lines: string[]; type?: string } | null = null;
  let fence: string | null = null;
  const flush = () => {
    if (active) panels.push({ id: active.id, title: active.title, type: active.type, body: active.lines.join('\n') });
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const f = line.match(/^\s*(`{3,}|~{3,})/);
    if (f) {
      if (!fence) fence = f[1][0];
      else if (f[1][0] === fence) fence = null;
    }
    const heading = !fence && line.match(HEADING);
    if (heading) {
      flush();
      const marker = lines[i + 1]?.match(MARKER);
      const legacyType = LEGACY_PANEL_TYPES.get(heading[1].trim().toLowerCase());
      active = { id: marker?.[1] || makeId(), title: heading[1], type: marker?.[2] || legacyType, lines: [] };
      if (marker) i++;
    } else if (active) active.lines.push(line);
    else prefix.push(line);
  }
  flush();
  return { prefix: prefix.join('\n'), panels };
}

export function serializePanelDocument(doc: PanelDocument): string {
  const head = doc.prefix ? doc.prefix.replace(/\n*$/, '\n') : '';
  return head + doc.panels.map(panel => `# ${panel.title}\n<!-- case-study-panel:${panel.id}${panel.type ? ` type:${panel.type}` : ""} -->\n${panel.body}`).join('\n');
}

export function updatePanel(doc: PanelDocument, id: string, update: Partial<Pick<ContentPanel, 'title' | 'body'>>): PanelDocument {
  if (!doc.panels.some(panel => panel.id === id)) throw new Error('Panel not found');
  return { ...doc, panels: doc.panels.map(panel => panel.id === id ? { ...panel, ...update } : panel) };
}

export function removePanel(doc: PanelDocument, id: string): PanelDocument {
  if (!doc.panels.some(panel => panel.id === id)) throw new Error('Panel not found');
  return { ...doc, panels: doc.panels.filter(panel => panel.id !== id) };
}

export function reorderPanels(doc: PanelDocument, ids: string[]): PanelDocument {
  const byId = new Map(doc.panels.map(panel => [panel.id, panel]));
  if (ids.length !== byId.size || new Set(ids).size !== ids.length || ids.some(id => !byId.has(id))) {
    throw new Error('Reorder must contain every panel exactly once');
  }
  return { ...doc, panels: ids.map(id => byId.get(id)!) };
}

export type PanelLayoutItem =
  | { kind: 'content'; id: string }
  | { kind: 'gallery'; id: string };

/** Build display order from legacy gallery insertion positions without changing content. */
export function makePanelLayout(panels: ContentPanel[], galleries: { id: string; position: number }[]): PanelLayoutItem[] {
  const slots = new Map<number, { kind: 'gallery'; id: string }[]>();
  for (const gallery of galleries) {
    const position = Math.max(0, Math.min(panels.length, Math.floor(Number.isFinite(gallery.position) ? gallery.position : panels.length)));
    const group = slots.get(position) || [];
    group.push({ kind: 'gallery', id: gallery.id });
    slots.set(position, group);
  }
  const layout: PanelLayoutItem[] = [];
  for (let i = 0; i <= panels.length; i++) {
    layout.push(...(slots.get(i) || []));
    if (i < panels.length) layout.push({ kind: 'content', id: panels[i].id });
  }
  return layout;
}

/** Move one item and calculate both content order and gallery insertion positions. */
export function movePanelLayout(layout: PanelLayoutItem[], item: PanelLayoutItem, direction: 'up' | 'down') {
  const index = layout.findIndex(entry => entry.kind === item.kind && entry.id === item.id);
  const nextIndex = index + (direction === 'up' ? -1 : 1);
  if (index < 0 || nextIndex < 0 || nextIndex >= layout.length) return null;
  const next = layout.slice();
  [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
  let contentCount = 0;
  const galleryPositions = new Map<string, number>();
  const contentIds: string[] = [];
  for (const entry of next) {
    if (entry.kind === 'content') { contentIds.push(entry.id); contentCount++; }
    else galleryPositions.set(entry.id, contentCount);
  }
  return { layout: next, contentIds, galleryPositions };
}

/** Deterministic IDs are used only until the next edit persists the migrated document. */
export function readPanelDocument(markdown: string): PanelDocument {
  let i = 0;
  const used = new Set([...String(markdown || '').matchAll(/<!-- case-study-panel:([a-zA-Z0-9_-]+)/g)].map(m => m[1]));
  return parsePanelDocument(markdown, () => { let id; do { id = `legacy-${++i}`; } while (used.has(id)); used.add(id); return id; });
}

export const contentPanelKey = (id: string) => `__PANEL__:${id}`;
export const panelIdFromKey = (key: string) => key.startsWith('__PANEL__:') ? key.slice(10) : null;

/** Reorder only the visible content panels, keeping hidden legacy panels in place. */
export function reorderVisiblePanels(doc: PanelDocument, layoutKeys: string[]): PanelDocument {
  const ids = layoutKeys.map(panelIdFromKey).filter((id): id is string => id !== null);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate panel ID in layout');
  const selected = new Set(ids);
  const known = new Set(doc.panels.map(panel => panel.id));
  if (ids.some(id => !known.has(id))) throw new Error('Unknown panel in layout');
  const queue = [...ids];
  const allIds = doc.panels.map(panel => selected.has(panel.id) ? queue.shift()! : panel.id);
  return reorderPanels(doc, allIds);
}
