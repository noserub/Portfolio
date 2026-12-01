import type { ProjectData } from "../ProjectImage";
import { getProjectLinksFromProject } from "../../lib/projectLinks";

export function ProjectCardLinks({ project }: { project: ProjectData }) {
  const links = getProjectLinksFromProject(project as unknown as Record<string, unknown>)
    .filter((link) => /^(?:https?:\/\/[^\s\\]+|\/(?!\/)[^\s\\]*)$/i.test(link.href));
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap gap-4 py-3 text-sm">
      {links.map((link, index) => (
        <a key={index} href={link.href} target={link.href.startsWith("/") ? undefined : "_blank"}
          rel={link.href.startsWith("/") ? undefined : "noopener noreferrer"}
          className="underline underline-offset-4"
          onClick={(event) => event.stopPropagation()}>
          {link.label}
        </a>
      ))}
    </div>
  );
}
