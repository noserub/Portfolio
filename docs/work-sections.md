# Work sections

In edit mode, choose **Set up Work sections** in the Work area or home editor. This starts with Featured case studies, Independent products, and More work. Existing sites retain their current grid until setup is saved.

Use **Manage Work sections** to rename, add, reorder, show/hide, or remove sections, and choose a featured lead or equal-size grid. A populated section needs a destination before removal. All sections can be hidden. Empty sections are omitted for visitors.

Each project card has a section selector and keyboard-accessible reorder buttons. Dragging reorders within the section. Category filters span all sections; reordering preserves the relative order of projects excluded by the filter. Section membership is independent of project type. Unassigned projects appear in an editor-only recovery area.

**New project** inside a section assigns the created project there. Copies start as drafts immediately after their source. Existing project links display separately below the card so its detail navigation remains intact.

Configuration is stored as optional `workSections` in `profiles.hero_text`. No database migration is required. Saves use the existing home CMS, serialize profile writes, and reject conflicting server revisions while retaining the local draft. Project detail URLs are unaffected by section visibility. The static homepage also respects section visibility.

Verification:

```sh
node tests/work-sections.cjs
node tests/work-sections-save.cjs
node tests/public-pages-prerender.cjs
npx vite build
```
