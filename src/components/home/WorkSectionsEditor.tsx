import { useState } from "react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  createInitialWorkSections, removeWorkSection, type WorkProject, type WorkSection,
} from "../../lib/workSections";

interface Props {
  sections?: WorkSection[];
  projects: WorkProject[];
  onChange: (sections: WorkSection[]) => void;
  loading?: boolean;
}

export function WorkSectionsEditor({ sections, projects, onChange, loading = false }: Props) {
  const [destinations, setDestinations] = useState<Record<string, string>>({});
  if (loading) return <p role="status" className="my-4 text-sm text-muted-foreground">Loading Work sections…</p>;
  if (!sections) {
    return (
      <div className="my-4 space-y-2">
        <Button type="button" variant="outline" onClick={() => onChange(createInitialWorkSections(projects))}>
          Set up Work sections
        </Button>
        <p className="text-sm text-muted-foreground">
          Organize projects into Featured case studies, Independent products, and More work.
        </p>
      </div>
    );
  }
  const patch = (id: string, change: Partial<WorkSection>) =>
    onChange(sections.map((section) => section.id === id ? { ...section, ...change } : section));
  const move = (index: number, direction: number) => {
    const next = [...sections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };
  return (
    <details className="my-4 rounded-xl border border-border p-4">
      <summary className="cursor-pointer font-medium">Manage Work sections</summary>
      <div className="mt-4 space-y-4">
        {sections.map((section, index) => (
          <div key={section.id} className="space-y-3 rounded-lg border border-border p-3">
            <label className="block text-sm">
              Section label
              <Input value={section.label} onChange={(event) => patch(section.id, { label: event.target.value })} />
            </label>
            {!section.label.trim() && <p role="alert" className="text-sm text-destructive">Enter a section label to save.</p>}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={section.visible}
                  onChange={(event) => patch(section.id, { visible: event.target.checked })} />
                Show section
              </label>
              <label className="text-sm">
                Layout{" "}
                <select className="rounded border border-border bg-background p-2" value={section.layout}
                  onChange={(event) => patch(section.id, { layout: event.target.value as WorkSection["layout"] })}>
                  <option value="featured">Featured lead</option>
                  <option value="grid">Equal-size grid</option>
                </select>
              </label>
              <Button type="button" size="sm" variant="outline" disabled={index === 0}
                aria-label={`Move ${section.label} up`} onClick={() => move(index, -1)}>Move up</Button>
              <Button type="button" size="sm" variant="outline" disabled={index === sections.length - 1}
                aria-label={`Move ${section.label} down`} onClick={() => move(index, 1)}>Move down</Button>
            </div>
            {section.projectIds.length > 0 && (
              <label className="block text-sm">
                Move projects before removing{" "}
                <select className="rounded border border-border bg-background p-2"
                  value={destinations[section.id] ?? ""}
                  onChange={(event) => setDestinations((current) => ({ ...current, [section.id]: event.target.value }))}>
                  <option value="">Choose destination</option>
                  {sections.filter((other) => other.id !== section.id).map((other) =>
                    <option key={other.id} value={other.id}>{other.label || "Untitled section"}</option>)}
                </select>
              </label>
            )}
            <Button type="button" size="sm" variant="outline"
              disabled={section.projectIds.length > 0 && !sections.some((other) =>
                other.id !== section.id && other.id === destinations[section.id])}
              onClick={() => onChange(removeWorkSection(sections, section.id, destinations[section.id]))}>
              Remove section
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" onClick={() => onChange([...sections, {
          id: crypto.randomUUID(), label: "New section", visible: true, layout: "grid", projectIds: [],
        }])}>Add section</Button>
      </div>
    </details>
  );
}
