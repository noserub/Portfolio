import { useCallback, useRef, type Dispatch, type SetStateAction } from "react";
import type { HomePageContentV2 } from "../lib/homePageContent";
import {
  assignWorkProject, removeWorkProject, type WorkSection,
} from "../lib/workSections";

export function useWorkSections(
  content: HomePageContentV2,
  setContent?: Dispatch<SetStateAction<HomePageContentV2>>,
  persist?: (content: HomePageContentV2) => Promise<boolean>,
) {
  const latest = useRef(content);
  latest.current = content;
  const creationSection = useRef<string | null>(null);
  const changeSections = useCallback((sections: WorkSection[]) => {
    const next = { ...latest.current, workSections: sections };
    latest.current = next;
    setContent?.(next);
  }, [setContent]);
  const projectCreated = useCallback(async (id: string) => {
    const sections = latest.current.workSections;
    const destination = creationSection.current;
    creationSection.current = null;
    if (!sections || !destination) return true;
    if (!sections.some((section) => section.id === destination)) return false;
    const next = { ...latest.current, workSections: assignWorkProject(sections, id, destination) };
    latest.current = next;
    setContent?.(next);
    return persist ? persist(next) : false;
  }, [setContent, persist]);
  const projectDuplicated = useCallback((originalId: string, copyId: string) => {
    const sections = latest.current.workSections;
    const source = sections?.find((section) => section.projectIds.includes(originalId));
    if (sections && source) changeSections(assignWorkProject(sections, copyId, source.id, originalId));
  }, [changeSections]);
  const projectDeleted = useCallback((id: string) => {
    if (latest.current.workSections) changeSections(removeWorkProject(latest.current.workSections, id));
  }, [changeSections]);
  return { changeSections, creationSection, projectCreated, projectDuplicated, projectDeleted };
}
