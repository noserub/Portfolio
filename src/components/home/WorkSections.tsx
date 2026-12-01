import "./WorkSections.css";
import { useRef, type ReactNode } from "react";
import type { ProjectData } from "../ProjectImage";
import { Button } from "../ui/button";
import {
  assignWorkProject, moveWorkProject, removeWorkProject, resolveWorkSections, type WorkSection,
} from "../../lib/workSections";
import { ProjectCardLinks } from "./ProjectCardLinks";

interface Props {
  sections: WorkSection[];
  projects: ProjectData[];
  filter: string | null;
  isEditMode: boolean;
  modern?: boolean;
  featuredProjectId?: string | null;
  onChange?: (sections: WorkSection[]) => void;
  onCreate: (sectionId: string) => void;
  renderCard: (project: ProjectData, layout: "regular" | "wide", index: number,
    onMove: (dragId: string, hoverId: string) => void) => ReactNode;
}

export function WorkSections({
  sections, projects, filter, isEditMode, modern = false, featuredProjectId, onChange, onCreate, renderCard,
}: Props) {
  const latestSections = useRef(sections);
  latestSections.current = sections;
  const change = (update: (current: WorkSection[]) => WorkSection[]) => {
    const next = update(latestSections.current);
    latestSections.current = next;
    onChange?.(next);
  };
  const move = (dragId: string, hoverId: string) => change((current) => moveWorkProject(current, dragId, hoverId));
  const groups = resolveWorkSections(sections, projects, filter, isEditMode);
  const assigned = new Set(sections.flatMap((section) => section.projectIds));
  const unassigned = projects.filter((project) => !assigned.has(project.id));
  const renderProject = (project: ProjectData, layout: "regular" | "wide", index: number, section?: WorkSection) => {
    const fullOrder = section
      ? groups.find((group) => group.section.id === section.id)?.projects.map((entry) => entry.id) ?? []
      : [];
    const position = fullOrder.indexOf(project.id);
    return (
      <div key={project.id} className="work-section-project" style={layout === "wide" ? { gridColumn: "1 / -1" } : undefined}>
        {isEditMode && (
          <div className="work-section-project__controls mb-2 flex flex-wrap items-center gap-2">
            <label className="text-sm">
              Section{" "}
              <select className="rounded border border-border bg-background p-2"
                aria-label={`Section for ${project.title}`} value={section?.id ?? ""}
                onChange={(event) => change((current) => event.target.value
                  ? assignWorkProject(current, project.id, event.target.value)
                  : removeWorkProject(current, project.id))}>
                <option value="">Unassigned</option>
                {sections.map((option) => <option key={option.id} value={option.id}>
                  {option.label || "Untitled section"}{option.visible ? "" : " (hidden)"}
                </option>)}
              </select>
            </label>
            {section && <>
              <Button type="button" size="sm" variant="outline" disabled={position <= 0}
                aria-label={`Move ${project.title} up`}
                onClick={() => move(project.id, fullOrder[position - 1])}>Move up</Button>
              <Button type="button" size="sm" variant="outline" disabled={position === fullOrder.length - 1}
                aria-label={`Move ${project.title} down`}
                onClick={() => move(project.id, fullOrder[position + 1])}>Move down</Button>
            </>}
          </div>
        )}
        <div className="work-section-project__card">{renderCard(project, layout, index, move)}</div>
        <div className="work-section-project__links"><ProjectCardLinks project={project} /></div>
      </div>
    );
  };
  return (
    <div className="space-y-12">
      {groups.map(({ section, projects: entries }) => {
        const pinned = section.layout === "featured"
          ? entries.find((project) => project.id === featuredProjectId) ?? entries[0] : undefined;
        const ordered = pinned ? [pinned, ...entries.filter((project) => project.id !== pinned.id)] : entries;
        return (
          <section key={section.id} aria-labelledby={`work-section-${section.id}`}>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 id={`work-section-${section.id}`} className="text-lg font-semibold">
                {section.label}{isEditMode && !section.visible ? " · Hidden" : ""}
              </h2>
              {isEditMode && <Button type="button" size="sm" variant="outline" onClick={() => onCreate(section.id)}>
                New project
              </Button>}
            </div>
            {isEditMode && !entries.length && <p className="mb-4 text-sm text-muted-foreground">No projects in this section match the current filter.</p>}
            <div className={`work-sections-grid${modern ? "" : " work-sections-grid--classic"}`}>
              {ordered.map((project, index) => renderProject(project,
                section.layout === "featured" && index === 0 ? "wide" : "regular", index, section))}
            </div>
          </section>
        );
      })}
      {isEditMode && unassigned.length > 0 && (
        <section aria-label="Unassigned projects">
          <h2 className="mb-2 text-lg font-semibold">Unassigned</h2>
          <p className="mb-4 text-sm text-muted-foreground">Choose a section to show these projects on Work.</p>
          <div className="work-sections-grid">
            {unassigned.map((project, index) => renderProject(project, "regular", index))}
          </div>
        </section>
      )}
      {!isEditMode && !groups.length && filter && filter !== "all" && (
        <p className="text-sm text-muted-foreground">No projects match this filter.</p>
      )}
    </div>
  );
}
