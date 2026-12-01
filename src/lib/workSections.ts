export interface WorkSection {
  id: string;
  label: string;
  visible: boolean;
  layout: "featured" | "grid";
  projectIds: string[];
}

export interface WorkProject {
  id: string;
  title: string;
  published?: boolean;
  projectType?: string;
  sortOrder?: number;
}

export function normalizeWorkSections(raw: unknown): WorkSection[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const sectionIds = new Set<string>();
  const projectIds = new Set<string>();
  return raw.flatMap((value) => {
    if (!value || typeof value !== "object") return [];
    const row = value as Record<string, unknown>;
    if (typeof row.id !== "string" || !row.id || sectionIds.has(row.id)) return [];
    sectionIds.add(row.id);
    const ids = Array.isArray(row.projectIds) ? row.projectIds.filter((id): id is string => {
      if (typeof id !== "string" || !id || projectIds.has(id)) return false;
      projectIds.add(id);
      return true;
    }) : [];
    return [{
      id: row.id,
      label: typeof row.label === "string" ? row.label : "Work",
      visible: row.visible !== false,
      layout: row.layout === "featured" ? "featured" as const : "grid" as const,
      projectIds: ids,
    }];
  });
}

export function createInitialWorkSections(projects: WorkProject[]): WorkSection[] {
  const sections: WorkSection[] = [
    { id: "featured", label: "Featured case studies", visible: true, layout: "featured", projectIds: [] },
    { id: "independent", label: "Independent products", visible: true, layout: "grid", projectIds: [] },
    { id: "more", label: "More work", visible: true, layout: "grid", projectIds: [] },
  ];
  const ordered = [...projects].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const leadPatterns = [/trusted.*hr|hr.*agent|hr.*assistant/i, /ask oracle|enterprise.*ai|source grounded.*ai/i, /t:slim|tandem/i];
  for (const pattern of leadPatterns) {
    const match = ordered.find((project) => pattern.test(project.title));
    if (match && !sections[0].projectIds.includes(match.id)) sections[0].projectIds.push(match.id);
  }
  for (const project of ordered) {
    if (sections[0].projectIds.includes(project.id)) continue;
    sections[/skype|massroots/i.test(project.title) ? 2 : 0].projectIds.push(project.id);
  }
  return sections;
}

/** Moving and duplicating both remove prior membership before inserting. */
export function assignWorkProject(
  sections: WorkSection[], projectId: string, destinationId: string, afterId?: string,
): WorkSection[] {
  if (!sections.some((section) => section.id === destinationId)) return sections;
  return sections.map((section) => {
    const ids = section.projectIds.filter((id) => id !== projectId);
    if (section.id === destinationId) {
      const afterIndex = afterId ? ids.indexOf(afterId) : -1;
      ids.splice(afterIndex < 0 ? ids.length : afterIndex + 1, 0, projectId);
    }
    return { ...section, projectIds: ids };
  });
}

export function removeWorkProject(sections: WorkSection[], projectId: string): WorkSection[] {
  return sections.map((section) => ({ ...section, projectIds: section.projectIds.filter((id) => id !== projectId) }));
}

export function moveWorkProject(sections: WorkSection[], dragId: string, hoverId: string): WorkSection[] {
  return sections.map((section) => {
    const from = section.projectIds.indexOf(dragId);
    const to = section.projectIds.indexOf(hoverId);
    if (from < 0 || to < 0 || from === to) return section;
    const ids = [...section.projectIds];
    ids.splice(from, 1);
    ids.splice(to, 0, dragId);
    return { ...section, projectIds: ids };
  });
}

export function removeWorkSection(sections: WorkSection[], id: string, destinationId?: string): WorkSection[] {
  const removed = sections.find((section) => section.id === id);
  if (!removed) return sections;
  if (removed.projectIds.length && (!destinationId || destinationId === id ||
    !sections.some((section) => section.id === destinationId))) return sections;
  return sections.filter((section) => section.id !== id).map((section) => ({
    ...section,
    projectIds: section.id === destinationId
      ? [...section.projectIds, ...removed.projectIds] : [...section.projectIds],
  }));
}

export function resolveWorkSections<T extends WorkProject>(
  sections: WorkSection[], projects: T[], filter: string | null, editMode: boolean,
): Array<{ section: WorkSection; projects: T[] }> {
  const byId = new Map(projects.map((project) => [project.id, project]));
  return sections.flatMap((section) => {
    if (!editMode && !section.visible) return [];
    const entries = section.projectIds.flatMap((id) => {
      const project = byId.get(id);
      if (!project || (!editMode && !project.published)) return [];
      if (filter && filter !== "all" && project.projectType !== filter &&
        !(editMode && !project.published)) return [];
      return [project];
    });
    return !editMode && !entries.length ? [] : [{ section, projects: entries }];
  });
}
