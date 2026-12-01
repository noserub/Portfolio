import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { useDesignVariant } from "../../design/DesignVariantContext";
import { MarkdownRenderer } from "../MarkdownRenderer";
import { readPanelDocument, serializePanelDocument, updatePanel, removePanel, contentPanelKey } from "../../lib/caseStudyPanelModel";
import { CaseStudyBeforeAfter } from "./CaseStudyBeforeAfter";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { Input } from "../ui/input";
import { cn } from "../ui/utils";
import { sanitizeCaseStudySectionBody } from "../../utils/sanitizeCaseStudySectionBody";
import {
  PORTFOLIO_ACCENT,
  PORTFOLIO_ANIMATED_BORDER_GRADIENTS,
  PORTFOLIO_CARD_TILE_GRADIENTS,
  PORTFOLIO_CHALLENGE_GRADIENT,
  PORTFOLIO_ICON_COLOR_CLASS,
  portfolioAccentAlpha,
  portfolioAccentFromGradient,
  portfolioAccentGlowFromGradient,
  portfolioSectionGradientAt,
} from "../../lib/modernSurfaces";
import { 
  Target, 
  Award, 
  Lightbulb, 
  BarChart3, 
  Rocket, 
  UserCheck, 
  Star,
  Layout,
  MapPin,
  Search,
  TrendingUp,
  Users,
  Key,
  User,
  CheckCircle,
  AlertCircle,
  Info,
  ChevronDown,
  ChevronUp,
  Edit2,
  Save,
  X,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown
} from "lucide-react";
import type { CaseStudyGallerySection } from "../../types/caseStudySections";
import { gallerySectionKey, parseGallerySectionKey } from "../../types/caseStudySections";
import {
  collapseDuplicateCaseStudySections,
  extractRawSectionBody,
  flattenProseSectionHeadings,
  isProseCaseStudyTitle,
  isResearchInsightsSectionTitle,
  parseCaseStudySections,
  removeCaseStudySectionMarkdown,
  replaceCaseStudySectionMarkdown,
  splitCardSectionLeadIn,
} from "../../lib/parseCaseStudySections";
import {
  isKeyDecisionsSectionTitle,
  splitExpandableCardBody,
} from "../../lib/splitExpandableCardBody";

interface CaseStudySectionsProps {
  content: string;
  latestProjectContent?: string; // Latest saved project content for accurate card counting
  imageGallerySlot?: React.ReactNode;
  videoSlot?: React.ReactNode;
  flowDiagramSlot?: React.ReactNode;
  isEditMode?: boolean;
  onEditClick?: () => void;
  atAGlanceSidebar?: React.ReactNode;
  impactSidebar?: React.ReactNode;
  onContentUpdate?: (newContent: string) => void;
  projectImagesPosition?: number;
  videosPosition?: number;
  flowDiagramsPosition?: number;
  solutionCardsPosition?: number;
  onMoveProjectImages?: (direction: 'up' | 'down') => void;
  onMoveVideos?: (direction: 'up' | 'down') => void;
  onMoveFlowDiagrams?: (direction: 'up' | 'down') => void;
  onMoveSolutionCards?: (direction: 'up' | 'down') => void;
  onRemoveProjectImages?: () => void;
  onRemoveVideos?: () => void;
  onRemoveFlowDiagrams?: () => void;
  onRemoveSolutionCards?: () => void;
  onMoveMarkdownSection?: (sectionTitle: string, direction: 'up' | 'down', layoutKeys: string[]) => void;
  sectionPositions?: Record<string, number>;
  onCardTruncationChange?: (sectionId: string, enabled: boolean) => void;
  actualPositions?: {
    projectImages: number;
    videos: number;
    flowDiagrams: number;
    solutionCards: number;
    total: number;
  };
  totalSections?: number;
  keyFeaturesColumns?: 1 | 2 | 3;
  onKeyFeaturesColumnsChange?: (columns: 1 | 2 | 3) => void;
  researchInsightsColumns?: 1 | 2 | 3;
  onResearchInsightsColumnsChange?: (columns: 1 | 2 | 3) => void;
  /** 0 shows full cards. Positive values clamp lines, with an optional manual fold. */
  decisionPreviewSentences?: number;
  decisionColumns?: 1 | 2 | 3;
  onDecisionColumnsChange?: (columns: 1 | 2 | 3) => void;
  onDecisionPreviewSentencesChange?: (count: number) => void;
  /** Lucide icons on My role subsection cards and similar. Off by default. */
  caseStudyDecorativeIcons?: boolean;
  /** Repeatable image/video galleries with custom titles (preferred over legacy slots). */
  unifiedGallerySections?: CaseStudyGallerySection[];
  renderUnifiedGallery?: (section: CaseStudyGallerySection) => React.ReactNode;
  onMoveUnifiedGallery?: (
    sectionId: string,
    direction: 'up' | 'down',
    layoutKeys: string[],
    currentIndex: number,
  ) => void;
  onRemoveUnifiedGallery?: (sectionId: string) => void;
}

// Map section titles to icons and gradients
const sectionConfig: Record<string, { icon: any; gradient: string; iconColor: string }> = {
  "At a glance": { 
    icon: Info, 
    gradient: portfolioSectionGradientAt(0),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Overview": { 
    icon: Target, 
    gradient: portfolioSectionGradientAt(1),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "The challenge": { 
    icon: AlertCircle, 
    gradient: PORTFOLIO_CHALLENGE_GRADIENT,
    iconColor: "text-red-600 dark:text-red-400"
  },
  "My role & impact": { 
    icon: Award, 
    gradient: portfolioSectionGradientAt(2),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Research insights": { 
    icon: Lightbulb, 
    gradient: portfolioSectionGradientAt(3),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Key decisions": {
    icon: Key,
    gradient: portfolioSectionGradientAt(6),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Competitive analysis": { 
    icon: BarChart3, 
    gradient: portfolioSectionGradientAt(4),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "The solution: A new direction": { 
    icon: Rocket, 
    gradient: portfolioSectionGradientAt(5),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Key features": { 
    icon: CheckCircle, 
    gradient: portfolioSectionGradientAt(6),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Solution highlights": { 
    icon: CheckCircle, 
    gradient: portfolioSectionGradientAt(6),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Registration, onboarding and compliance": { 
    icon: UserCheck, 
    gradient: portfolioSectionGradientAt(7),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Product reviews": { 
    icon: Star, 
    gradient: portfolioSectionGradientAt(0),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Navigation, feeds, and business profiles": { 
    icon: Layout, 
    gradient: portfolioSectionGradientAt(1),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Dispensary finder": { 
    icon: MapPin, 
    gradient: portfolioSectionGradientAt(2),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Search, explore, and strain pages": { 
    icon: Search, 
    gradient: portfolioSectionGradientAt(3),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Business and consumer impact": { 
    icon: TrendingUp, 
    gradient: portfolioSectionGradientAt(4),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Scaling the design team": { 
    icon: Users, 
    gradient: portfolioSectionGradientAt(5),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Key takeaway": { 
    icon: Key, 
    gradient: portfolioSectionGradientAt(6),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Design team": { 
    icon: User, 
    gradient: portfolioSectionGradientAt(7),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  },
  "Key contributions": { 
    icon: Rocket, 
    gradient: portfolioSectionGradientAt(0),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  }
};

// Get section configuration with fallback for any sidebar section
const getSectionConfig = (title: string) => {
  if (sectionConfig[title]) {
    return sectionConfig[title];
  }

  const titleLower = title.toLowerCase();
  if (titleLower.includes("challenge")) {
    return sectionConfig["The challenge"];
  }
  if (titleLower.includes("overview")) {
    return sectionConfig["Overview"];
  }
  if (titleLower.includes("my role") || titleLower.includes("role & impact")) {
    return sectionConfig["My role & impact"];
  }
  if (isResearchInsightsSectionTitle(title)) {
    return sectionConfig["Research insights"];
  }
  if (titleLower.includes("competitive") || titleLower.includes("competitor")) {
    return sectionConfig["Competitive analysis"];
  }
  if (titleLower.includes("solution")) {
    return sectionConfig["The solution: A new direction"];
  }
  if (titleLower.includes("key feature") || titleLower.includes("project phase")) {
    return sectionConfig["Key features"];
  }
  if (isKeyDecisionsSectionTitle(title)) {
    return sectionConfig["Key decisions"];
  }

  // Default configuration for custom narrative sections
  return {
    icon: Info,
    gradient: portfolioSectionGradientAt(0),
    iconColor: PORTFOLIO_ICON_COLOR_CLASS
  };
};

const SIDEBAR_SECTION_TITLES = new Set([
  "Impact",
  "Tools",
  "At a glance",
  "Tech stack",
  "Sidebar 1",
  "Sidebar 2",
]);

type GalleryMergeKey =
  | "__PROJECT_IMAGES__"
  | "__VIDEOS__"
  | "__FLOW_DIAGRAMS__"
  | "__SOLUTION_CARDS__";

type MergedLayoutItem =
  | { kind: "section"; title: string }
  | { kind: "gallery"; key: GalleryMergeKey };

/**
 * ProjectDetail stores gallery positions as indices into the merged list of ALL
 * markdown sections + gallery slots. This component splices galleries into the
 * smaller `beforeSolution` list only — without mapping, saved indices point at
 * the wrong slot (e.g. images jump to the top when Key features + Overview exist).
 */
function mapGalleryPositionToBeforeSolutionInsertIndex(
  regularSections: Array<{ title: string }>,
  beforeSolution: Array<{ title: string }>,
  galleryKey: GalleryMergeKey,
  opts: {
    projectImagesPosition?: number;
    videosPosition?: number;
    flowDiagramsPosition?: number;
    solutionCardsPosition?: number | null;
    hasImageSlot: boolean;
    hasVideoSlot: boolean;
    hasFlowSlot: boolean;
    hasSolutionCardsSlot: boolean;
  },
): number {
  const sectionTitles = regularSections
    .filter((s) => !SIDEBAR_SECTION_TITLES.has(s.title))
    .map((s) => s.title);

  const insertions: Array<{ pos: number; key: GalleryMergeKey }> = [];
  if (opts.hasImageSlot && opts.projectImagesPosition != null && opts.projectImagesPosition >= 0) {
    insertions.push({ pos: opts.projectImagesPosition, key: "__PROJECT_IMAGES__" });
  }
  if (opts.hasVideoSlot && opts.videosPosition != null && opts.videosPosition >= 0) {
    insertions.push({ pos: opts.videosPosition, key: "__VIDEOS__" });
  }
  if (opts.hasFlowSlot && opts.flowDiagramsPosition != null && opts.flowDiagramsPosition >= 0) {
    insertions.push({ pos: opts.flowDiagramsPosition, key: "__FLOW_DIAGRAMS__" });
  }
  if (
    opts.hasSolutionCardsSlot &&
    opts.solutionCardsPosition != null &&
    opts.solutionCardsPosition >= 0
  ) {
    insertions.push({ pos: opts.solutionCardsPosition, key: "__SOLUTION_CARDS__" });
  }

  let items: MergedLayoutItem[] = sectionTitles.map((t) => ({ kind: "section", title: t }));
  insertions.sort((a, b) => b.pos - a.pos);
  for (const ins of insertions) {
    items.splice(Math.min(ins.pos, items.length), 0, { kind: "gallery", key: ins.key });
  }

  const gIdx = items.findIndex((i) => i.kind === "gallery" && i.key === galleryKey);
  if (gIdx === -1) {
    const fallback =
      galleryKey === "__PROJECT_IMAGES__"
        ? opts.projectImagesPosition ?? 2
        : galleryKey === "__VIDEOS__"
          ? opts.videosPosition ?? 0
          : galleryKey === "__FLOW_DIAGRAMS__"
            ? opts.flowDiagramsPosition ?? 0
            : opts.solutionCardsPosition ?? 0;
    return Math.min(Math.max(0, fallback), beforeSolution.length);
  }

  const beforeSolTitles = new Set(beforeSolution.map((s) => s.title));
  let count = 0;
  for (let i = 0; i < gIdx; i++) {
    const it = items[i];
    if (it.kind === "section" && beforeSolTitles.has(it.title)) {
      count++;
    }
  }
  return Math.min(count, beforeSolution.length);
}

function KeyDecisionCard({
  title,
  body,
  clampLines,
  gradient,
  isExpanded,
  onToggle,
}: {
  title: string;
  body: string;
  clampLines: number;
  gradient: string;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const { preview, rest, hasMore: hasMarkedRest } = splitExpandableCardBody(body, 0);
  const collapsedMarkdown = preview;
  const expandedMarkdown = hasMarkedRest ? `${preview}\n\n${rest}` : preview;
  const clampActive = clampLines > 0 && !isExpanded;

  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    if (isExpanded) return;
    const measureOverflow = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    measureOverflow();
    const observer = new ResizeObserver(measureOverflow);
    observer.observe(el);
    return () => observer.disconnect();
  }, [collapsedMarkdown, clampLines, isExpanded]);

  const showToggle = clampLines === 0 ? false : hasMarkedRest || overflows;

  return (
    <div className="relative p-6 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-xl border border-border/30 shadow-md overflow-hidden">
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl"
        style={{ background: gradient }}
      />
      <div className="relative z-10 flex flex-col">
        <h3 className="case-study-card-title text-lg mb-3">{title}</h3>
        <div
          ref={bodyRef}
          className={cn(
            "text-muted-foreground text-sm leading-snug key-decision-card-body",
            clampActive &&
              "overflow-hidden [&_.markdown-content-compact_p]:!my-0 [&_.markdown-content-compact_p]:inline [&_.markdown-content-compact_p+p]:before:content-[' ']",
          )}
          style={
            clampActive
              ? {
                  display: "-webkit-box",
                  WebkitLineClamp: clampLines,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }
              : undefined
          }
        >
          <MarkdownRenderer
            content={clampLines === 0 || isExpanded ? expandedMarkdown : collapsedMarkdown}
            variant="compact"
          />
        </div>
        {showToggle ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
              e.currentTarget.blur();
            }}
            className="mt-3 flex items-center gap-1 text-sm font-medium cursor-pointer hover:translate-x-0.5 transition-transform"
          >
            <span>{isExpanded ? "Show less" : "Show more"}</span>
            {isExpanded ? (
              <ChevronUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            ) : (
              <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            )}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function CaseStudySections({ 
  content, 
  latestProjectContent,
  imageGallerySlot,
  videoSlot,
  flowDiagramSlot,
  isEditMode, 
  onEditClick, 
  atAGlanceSidebar, 
  impactSidebar, 
  onContentUpdate,
  actualPositions,
  projectImagesPosition = 2, // Default: after Overview (position 2)
  videosPosition = 998, // Default: before Flow Diagrams
  solutionCardsPosition, // No default - only show if explicitly set
  flowDiagramsPosition = 1000,  // Default: at END (after Solution Cards)
  onMoveProjectImages,
  onMoveVideos,
  onMoveFlowDiagrams,
  onMoveSolutionCards,
  onRemoveProjectImages,
  onRemoveVideos,
  onRemoveFlowDiagrams,
  onRemoveSolutionCards,
  onMoveMarkdownSection,
  totalSections = 1000,
  keyFeaturesColumns = 3,
  onKeyFeaturesColumnsChange,
  researchInsightsColumns = 3,
  onResearchInsightsColumnsChange,
  sectionPositions = {},
  onCardTruncationChange,
  decisionColumns = 2,
  onDecisionColumnsChange,
  decisionPreviewSentences = 2,
  onDecisionPreviewSentencesChange,
  caseStudyDecorativeIcons = false,
  unifiedGallerySections = [],
  renderUnifiedGallery,
  onMoveUnifiedGallery,
  onRemoveUnifiedGallery,
}: CaseStudySectionsProps) {
  const { effectiveVariant } = useDesignVariant();
  const isModernDetail = effectiveVariant(Boolean(isEditMode)) === "modern";

  const [expandedCards, setExpandedCards] = useState<Set<number>>(new Set());
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editedSectionTitle, setEditedSectionTitle] = useState<string>("");
  const [editedSectionContent, setEditedSectionContent] = useState<string>("");
  const [originalSectionTitle, setOriginalSectionTitle] = useState<string>("");
  const [originalSectionContent, setOriginalSectionContent] = useState<string>("");

  const toggleCard = (index: number) => {
    setExpandedCards(prev => {
      const newSet = new Set(prev);
      if (newSet.has(index)) {
        newSet.delete(index);
      } else {
        newSet.add(index);
      }
      return newSet;
    });
  };

  const startEditingSection = (sectionTitle: string, sectionContent: string, sectionId: string) => {
    const rawBody = readPanelDocument(latestProjectContent || content).panels.find(p => p.id === sectionId)?.body;
    const editorBody = sanitizeCaseStudySectionBody(rawBody ?? sectionContent, sectionTitle);
    setEditingSection(sectionId);
    setEditedSectionTitle(sectionTitle);
    setEditedSectionContent(editorBody);
    setOriginalSectionTitle(sectionTitle);
    setOriginalSectionContent(editorBody);
  };

  const cancelSectionEdit = () => {
    setEditingSection(null);
    setEditedSectionTitle("");
    setEditedSectionContent("");
    setOriginalSectionTitle("");
    setOriginalSectionContent("");
  };

  const saveSectionEdit = (sectionTitle: string) => {
    if (!onContentUpdate) {
      console.error('No onContentUpdate callback provided');
      return;
    }

    // CRITICAL: Use latestProjectContent as the base, not content
    // content is cleaned/filtered and may be missing cards, but latestProjectContent has all saved cards
    const contentToEdit = latestProjectContent || content;
    const lookupTitle = (originalSectionTitle || sectionTitle).trim();
    const nextTitle = editedSectionTitle.trim() || lookupTitle;
    const sanitizedBody = sanitizeCaseStudySectionBody(editedSectionContent, nextTitle);
    if (!editingSection) return;
    const document = readPanelDocument(contentToEdit);
    const newContent = serializePanelDocument(updatePanel(document, editingSection, { title: nextTitle, body: sanitizedBody }));

    onContentUpdate(newContent);
    setEditingSection(null);
    setEditedSectionTitle("");
    setEditedSectionContent("");
    setOriginalSectionTitle("");
    setOriginalSectionContent("");
  };

  const addNewCard = () => {
    console.log('🚀 addNewCard called!', { hasOnContentUpdate: !!onContentUpdate, contentLength: content?.length, latestProjectContentLength: latestProjectContent?.length });
    
    if (!onContentUpdate) {
      console.error('No onContentUpdate callback provided');
      return;
    }

    // CRITICAL: Use latestProjectContent as the BASE for all operations, not content
    // content is cleaned/filtered and may be missing cards, but latestProjectContent has all saved cards
    const contentForCounting = latestProjectContent || content;
    const linesForCounting = contentForCounting.split('\n');
    console.log('📄 Content for counting lines:', linesForCounting.length, '| Using:', latestProjectContent ? 'latestProjectContent' : 'content');
    
    // Find "The solution" section and insert the new card right after it
    // Use latestProjectContent as the base, not content (which may be missing cards)
    const lines = (latestProjectContent || content).split('\n');
    console.log('📄 Initial content lines:', lines.length, '| Using:', latestProjectContent ? 'latestProjectContent (has all cards)' : 'content (may be missing cards)');
    
    // FIRST: Count existing "New Card" sections from LATEST PROJECT CONTENT (before any cleanup)
    // This is critical - we need to know what cards exist in the saved data before we modify anything
    const newCardPattern = /^#\s+New Card (\d+)/i;
    let maxCardNumber = 0;
    const foundCards: number[] = [];
    const matchingLines: string[] = [];
    for (let i = 0; i < linesForCounting.length; i++) {
      const line = linesForCounting[i];
      const trimmed = line.trim();
      const match = trimmed.match(newCardPattern);
      if (match) {
        const cardNumber = parseInt(match[1], 10);
        foundCards.push(cardNumber);
        matchingLines.push(`Line ${i}: "${trimmed}" -> Card ${cardNumber}`);
        if (cardNumber > maxCardNumber) {
          maxCardNumber = cardNumber;
        }
      }
    }
    
    // Also check for any header that contains "New Card" (case insensitive) to see if we're missing something
    const anyNewCardHeaders = linesForCounting
      .map((line, i) => {
        const trimmed = line.trim();
        const headerMatch = trimmed.match(/^#\s+(.+)$/);
        if (headerMatch) {
          const title = headerMatch[1];
          if (title.toLowerCase().includes('new card')) {
            return `Line ${i}: "${trimmed}"`;
          }
        }
        return null;
      })
      .filter(Boolean);
    
    console.log('🔢 Found existing cards in original content:', { 
      foundCards, 
      maxCardNumber, 
      nextCardNumber: maxCardNumber + 1,
      matchingLines,
      anyNewCardHeaders: anyNewCardHeaders.length > 0 ? anyNewCardHeaders : 'none'
    });
    
    const newLines: string[] = [];
    let foundSolutionSection = false;
    let cardInserted = false;
    let solutionSectionEndIndex = -1;
    let solutionSectionStartIndex = -1;
    
    // First pass: find "The solution" section (exact match or "The solution: ...") and where it ends
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const headerMatch = line.trim().match(/^#\s+(.+)$/);
      
      if (headerMatch) {
        const title = headerMatch[1].trim();
        const titleLower = title.toLowerCase();
        
        // Check if this is "The solution" section (exact match or starts with "The solution")
        // But not "Solution cards" or "New Card"
        if (titleLower === 'the solution' || (titleLower.startsWith('the solution') && !titleLower.includes('cards') && !titleLower.includes('new card'))) {
          if (!foundSolutionSection) {
            foundSolutionSection = true;
            solutionSectionStartIndex = i;
          }
        } else if (foundSolutionSection && solutionSectionStartIndex >= 0) {
          // Found the next section after "The solution" - mark where to insert
          solutionSectionEndIndex = i;
          break;
        }
      }
    }
    
    // If we didn't find another section, the solution section goes to the end
    if (foundSolutionSection && solutionSectionEndIndex === -1) {
      solutionSectionEndIndex = lines.length;
    }
    
    // Cleanup pass: Remove any orphaned "New Card" content inside the solution section
    // AND remove duplicate consecutive "The solution: A new direction" headers
    // This content appears without a proper header and should be removed
    const cleanedLines: string[] = [];
    let inSolutionSection = false;
    let skipOrphanedContent = false;
    // Match lines that look like default "New Card" content (with or without "- " prefix)
    let orphanedContentPattern = /^(\s*-\s*)?(Add content for|You can use Markdown formatting|Bullet points|\*\*Bold text\*\*|\*Italic text\*)/i;
    let foundSolutionInCleanup = false;
    let solutionStartInCleanup = -1;
    let lastSolutionHeader = ''; // Track the last solution header to detect duplicates
    let lastSolutionHeaderIndex = -1; // Track where we saw it
    let duplicateSolutionHeaderSkipped = false; // Track if we're skipping a duplicate
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const headerMatch = line.trim().match(/^#\s+(.+)$/);
      
      if (headerMatch) {
        const title = headerMatch[1].trim();
        const titleLower = title.toLowerCase();
        
        // Check if this is a duplicate solution header (consecutive duplicate)
        const isSolutionHeader = titleLower === 'the solution' || (titleLower.startsWith('the solution') && !titleLower.includes('cards') && !titleLower.includes('new card'));
        if (isSolutionHeader && lastSolutionHeader === title && lastSolutionHeaderIndex >= 0) {
          // Check if this is a duplicate by looking at the gap between headers
          // If there are only blank lines between them, it's a duplicate
          let onlyBlankLines = true;
          for (let j = lastSolutionHeaderIndex + 1; j < i; j++) {
            if (lines[j].trim() !== '') {
              onlyBlankLines = false;
              break;
            }
          }
          if (onlyBlankLines) {
            // This is a duplicate consecutive solution header - skip it
            console.log('🚫 Skipping duplicate solution header at line', i, ':', title);
            duplicateSolutionHeaderSkipped = true;
            inSolutionSection = true; // Stay in solution section
            // IMPORTANT: Don't update lastSolutionHeaderIndex - the original is still the last one we saw
            // But we do need to reset duplicateSolutionHeaderSkipped flag after processing
            continue; // Skip this duplicate header
          }
        }
        
        // Reset duplicate tracking if we see a different header
        if (!isSolutionHeader) {
          duplicateSolutionHeaderSkipped = false;
        }
        
        // Check if we're entering the solution section
        if (isSolutionHeader) {
          inSolutionSection = true;
          skipOrphanedContent = false;
          foundSolutionInCleanup = true;
          solutionStartInCleanup = i;
          lastSolutionHeader = title; // Track this solution header
          lastSolutionHeaderIndex = i;
          cleanedLines.push(line);
        } 
        // If we see a proper "New Card" header, it's valid - always preserve it
        else if (titleLower.startsWith('new card')) {
          inSolutionSection = false; // New Card headers are outside solution section
          skipOrphanedContent = false;
          lastSolutionHeader = ''; // Reset solution header tracking
          lastSolutionHeaderIndex = -1;
          cleanedLines.push(line);
        }
        // Check if we're leaving the solution section (any header after solution)
        else if (inSolutionSection && foundSolutionInCleanup && solutionStartInCleanup >= 0 && i > solutionStartInCleanup) {
          inSolutionSection = false;
          skipOrphanedContent = false;
          lastSolutionHeader = ''; // Reset solution header tracking
          lastSolutionHeaderIndex = -1;
          cleanedLines.push(line);
        }
        else {
          lastSolutionHeader = ''; // Reset solution header tracking
          lastSolutionHeaderIndex = -1;
          cleanedLines.push(line);
        }
      } else {
        // Non-header line
        const trimmedLine = line.trim();
        const isOrphanedContent = orphanedContentPattern.test(trimmedLine);
        
        if (inSolutionSection && isOrphanedContent) {
          // This is orphaned "New Card" content inside solution section - skip it
          skipOrphanedContent = true;
          continue;
        } else if (skipOrphanedContent) {
          // We're in a sequence of orphaned content - skip blank lines and more orphaned content
          if (trimmedLine === '' || isOrphanedContent) {
            continue;
          } else {
            // We've hit legitimate content - stop skipping
            skipOrphanedContent = false;
            cleanedLines.push(line);
          }
        } else {
          // Not orphaned content - check if the next lines might be orphaned
          // Look ahead to see if this blank line is followed by orphaned content
          if (inSolutionSection && trimmedLine === '' && i + 1 < lines.length) {
            const nextLine = lines[i + 1]?.trim() || '';
            if (orphanedContentPattern.test(nextLine)) {
              // This blank line is followed by orphaned content - skip it
              skipOrphanedContent = true;
              continue;
            }
          }
          cleanedLines.push(line);
        }
      }
    }
    
    // Use cleaned lines for the rest of the logic
    const cleanedContent = cleanedLines.join('\n');
    const cleanedLinesArray = cleanedContent.split('\n');
    
    // Debug: Log cleanup results
    const orphanedBefore = content.match(orphanedContentPattern)?.length || 0;
    const orphanedAfter = cleanedContent.match(orphanedContentPattern)?.length || 0;
    
    // Find all headers in cleaned content to see what was preserved
    const cleanedHeaders = cleanedLinesArray
      .map((line, i) => {
        const match = line.trim().match(/^#\s+(.+)$/);
        return match ? { line: i, title: match[1].trim() } : null;
      })
      .filter(Boolean);
    
    const allHeaderTitles = cleanedHeaders.map(h => h?.title).filter(Boolean);
    const hasNewCard1 = cleanedHeaders.some(h => h?.title?.toLowerCase().includes('new card 1'));
    const newCardHeaderTitles = cleanedHeaders.filter(h => h?.title?.toLowerCase().includes('new card')).map(h => h?.title);
    
    console.log('🧹 Cleanup:', { 
      orphanedBefore, 
      orphanedAfter, 
      linesRemoved: lines.length - cleanedLinesArray.length,
      totalHeaders: cleanedHeaders.length,
      allHeaders: allHeaderTitles,
      hasNewCard1,
      newCardHeaders: newCardHeaderTitles
    });
    
    // Re-check for existing cards in CLEANED content (in case cleanup preserved cards we missed)
    for (let i = 0; i < cleanedLinesArray.length; i++) {
      const line = cleanedLinesArray[i];
      const trimmed = line.trim();
      const match = trimmed.match(newCardPattern);
      if (match) {
        const cardNumber = parseInt(match[1], 10);
        if (!foundCards.includes(cardNumber)) {
          foundCards.push(cardNumber);
          console.log('🔍 Found additional card in cleaned content:', { line: i, cardNumber, lineText: trimmed });
        }
        if (cardNumber > maxCardNumber) {
          maxCardNumber = cardNumber;
        }
      }
    }
    
    console.log('🔢 Updated card count after cleanup:', { foundCards, maxCardNumber, nextCardNumber: maxCardNumber + 1 });
    
    // Recalculate solution section indices after cleanup
    foundSolutionSection = false;
    solutionSectionEndIndex = -1;
    solutionSectionStartIndex = -1;
    
    for (let i = 0; i < cleanedLinesArray.length; i++) {
      const line = cleanedLinesArray[i];
      const headerMatch = line.trim().match(/^#\s+(.+)$/);
      
      if (headerMatch) {
        const title = headerMatch[1].trim();
        const titleLower = title.toLowerCase();
        
        if (titleLower === 'the solution' || (titleLower.startsWith('the solution') && !titleLower.includes('cards') && !titleLower.includes('new card'))) {
          if (!foundSolutionSection) {
            foundSolutionSection = true;
            solutionSectionStartIndex = i;
          }
        } else if (foundSolutionSection && solutionSectionStartIndex >= 0) {
          solutionSectionEndIndex = i;
          break;
        }
      }
    }
    
    if (foundSolutionSection && solutionSectionEndIndex === -1) {
      solutionSectionEndIndex = cleanedLinesArray.length;
    }
    
    // Use maxCardNumber we already calculated from original content
    // No need to recount - we already know what cards exist

    // Create a new card section with default content
    const newCardNumber = maxCardNumber + 1;
    const newCardTitle = `New Card ${newCardNumber}`;
    const newCardContent = `Add content for ${newCardTitle} here.\n\nYou can use Markdown formatting:\n- Bullet points\n- **Bold text**\n- *Italic text*`;
    
    console.log('📝 Creating card:', { newCardTitle, newCardNumber });
    
    // Safety check: if this card number already exists, something went wrong
    if (foundCards.includes(newCardNumber)) {
      console.error('❌ ERROR: Card number already exists!', { newCardNumber, foundCards });
      // Still update content with cleaned version (removes orphaned content)
      onContentUpdate(cleanedContent);
      return;
    }
    
    // Find the last existing solution card (if any) to insert after it
    // Solution cards are sections that start with "New Card" or similar patterns
    let lastSolutionCardEndIndex = solutionSectionEndIndex;
    let needsSolutionSection = false;
    
    // If solution section doesn't exist, we need to create it
    // Find "Competitive analysis" or "Research insights" to insert "The solution" section after it
    if (!foundSolutionSection || solutionSectionEndIndex < 0) {
      needsSolutionSection = true;
      // Find "Competitive analysis" section or the last section
      for (let i = cleanedLinesArray.length - 1; i >= 0; i--) {
        const line = cleanedLinesArray[i];
        if (!line) continue;
        const headerMatch = line.trim().match(/^#\s+(.+)$/);
        if (headerMatch) {
          const title = headerMatch[1].trim().toLowerCase();
          // Find "Competitive analysis" or "Research insights" as insertion point for "The solution" section
          if (title === 'competitive analysis' || title === 'research insights') {
            // Find where this section ends (next header or end of file)
            lastSolutionCardEndIndex = i + 1;
            for (let j = i + 1; j < cleanedLinesArray.length; j++) {
              const nextLine = cleanedLinesArray[j];
              if (!nextLine) continue;
              if (nextLine.trim().match(/^#\s+/)) {
                lastSolutionCardEndIndex = j;
                break;
              }
              lastSolutionCardEndIndex = j + 1; // End of file
            }
            break;
          }
        }
      }
      // If still not found, insert at end of file
      if (lastSolutionCardEndIndex < 0) {
        lastSolutionCardEndIndex = cleanedLinesArray.length;
      }
    } else if (solutionSectionEndIndex >= 0) {
      // Solution section exists - find existing solution cards
      // First, find all solution card headers in cleaned content AFTER the solution section
      const solutionCardHeaders: Array<{ index: number; title: string }> = [];
      
      // If solutionSectionEndIndex equals array length, cards might be in original content but removed during cleanup
      // In that case, we need to find the last card in the ORIGINAL content and append after it
      if (solutionSectionEndIndex >= cleanedLinesArray.length && maxCardNumber > 0) {
        // Cards exist in original content but might have been removed during cleanup
        // Find the last card in ORIGINAL content (lines array) and insert after it
        console.log('🔍 Solution section at end, but cards exist in original content. Finding last card in original content.');
        
        // Search for solution cards in ORIGINAL content (lines array)
        // Start from solutionSectionStartIndex (where "The solution" starts) or solutionSectionEndIndex
        // If solutionSectionEndIndex === lines.length, search backwards from the end
        const originalSolutionCardHeaders: Array<{ index: number; title: string }> = [];
        const searchStartIndex = solutionSectionEndIndex < lines.length ? solutionSectionEndIndex : solutionSectionStartIndex;
        
        for (let i = searchStartIndex; i < lines.length; i++) {
          const line = lines[i];
          if (!line) continue;
          const headerMatch = line.trim().match(/^#\s+(.+)$/);
          if (headerMatch) {
            const title = headerMatch[1].trim();
            if (newCardPattern.test(line.trim())) {
              originalSolutionCardHeaders.push({ index: i, title });
              console.log('🔍 Found card in original content at index', i, ':', title);
            } else {
              // Found a non-solution-card section - stop searching
              break;
            }
          }
        }
        
        // Also search backwards from the end if we didn't find any cards
        if (originalSolutionCardHeaders.length === 0 && solutionSectionEndIndex >= lines.length) {
          console.log('🔍 Searching backwards from end of file for cards...');
          for (let i = lines.length - 1; i >= solutionSectionStartIndex; i--) {
            const line = lines[i];
            if (!line) continue;
            const headerMatch = line.trim().match(/^#\s+(.+)$/);
            if (headerMatch) {
              const title = headerMatch[1].trim();
              if (newCardPattern.test(line.trim())) {
                originalSolutionCardHeaders.push({ index: i, title });
                console.log('🔍 Found card in original content (backwards search) at index', i, ':', title);
                break; // Found the last card, stop searching
              } else if (title.toLowerCase().includes('solution')) {
                // We've reached "The solution" section, stop searching backwards
                break;
              }
            }
          }
        }
        
        if (originalSolutionCardHeaders.length > 0) {
          // Found cards in original content - find where the LAST one ends
          const lastCardHeader = originalSolutionCardHeaders[originalSolutionCardHeaders.length - 1];
          let originalCardEndIndex = lastCardHeader.index + 1;
          
          // Find where this card ends (next header or end of file) in ORIGINAL content
          for (let j = lastCardHeader.index + 1; j < lines.length; j++) {
            const nextLine = lines[j];
            if (!nextLine) continue;
            if (nextLine.trim().match(/^#\s+/)) {
              originalCardEndIndex = j;
              break;
            }
            originalCardEndIndex = j + 1;
          }
          
          // Now we need to insert the new card content at the end of cleaned content
          // The cleaned content doesn't have "New Card 9", so we append at the end
          // This will add "New Card 10" after whatever is in the cleaned content
          lastSolutionCardEndIndex = cleanedLinesArray.length;
          console.log('🔍 Last card in original content ends at:', {
            lastCardTitle: lastCardHeader.title,
            originalCardEndIndex,
            cleanedContentLength: cleanedLinesArray.length,
            action: 'Appending new card at end of cleaned content'
          });
        } else {
          // No cards found even in original - append at end
          lastSolutionCardEndIndex = cleanedLinesArray.length;
          console.log('🔍 No cards found in original content either - appending at end');
        }
      } else if (solutionSectionEndIndex < cleanedLinesArray.length) {
        // Search for cards in cleaned content
        console.log('🔍 Searching for solution cards:', {
          solutionSectionEndIndex,
          cleanedLinesLength: cleanedLinesArray.length,
          previewAtSolutionEnd: cleanedLinesArray.slice(Math.max(0, solutionSectionEndIndex - 2), Math.min(cleanedLinesArray.length, solutionSectionEndIndex + 5)),
          lineAtSolutionEnd: cleanedLinesArray[solutionSectionEndIndex]?.substring(0, 100)
        });
        
        for (let i = solutionSectionEndIndex; i < cleanedLinesArray.length; i++) {
          const line = cleanedLinesArray[i];
          if (!line) continue;
          const headerMatch = line.trim().match(/^#\s+(.+)$/);
          if (headerMatch) {
            const title = headerMatch[1].trim();
            const isNewCard = newCardPattern.test(line.trim());
            console.log('🔍 Checking line', i, ':', title, '| isNewCard:', isNewCard);
            if (isNewCard) {
              solutionCardHeaders.push({ index: i, title });
            } else {
              // Found a non-solution-card section - stop searching
              console.log('🔍 Stopping search - found non-solution-card section:', title);
              break;
            }
          }
        }
        
        console.log('🔍 Found solution card headers:', solutionCardHeaders);
        
        if (solutionCardHeaders.length > 0) {
          // Found solution cards - find where the LAST one ends
          const lastCardHeader = solutionCardHeaders[solutionCardHeaders.length - 1];
          let cardEndIndex = lastCardHeader.index + 1;
          
          // Find where this card ends (next header or end of file)
          for (let j = lastCardHeader.index + 1; j < cleanedLinesArray.length; j++) {
            const nextLine = cleanedLinesArray[j];
            if (!nextLine) continue;
            if (nextLine.trim().match(/^#\s+/)) {
              // Found next section header - this is the end of the last card
              cardEndIndex = j;
              break;
            }
            cardEndIndex = j + 1; // End of file
          }
          
          lastSolutionCardEndIndex = cardEndIndex;
          console.log('🔍 Last solution card ends at:', {
            lastCardTitle: lastCardHeader.title,
            lastCardStartIndex: lastCardHeader.index,
            lastCardEndIndex: cardEndIndex,
            nextLinePreview: cleanedLinesArray[cardEndIndex]?.substring(0, 50)
          });
        } else {
          // No solution cards found in cleaned content - check if there's a card at solutionSectionEndIndex
          // that wasn't matched by the pattern
          const lineAtEnd = cleanedLinesArray[solutionSectionEndIndex];
          if (lineAtEnd) {
            const trimmed = lineAtEnd.trim();
            const headerMatch = trimmed.match(/^#\s+(.+)$/);
            if (headerMatch) {
              const title = headerMatch[1].trim();
              // Check if this looks like a solution card (even if pattern didn't match)
              if (title.toLowerCase().includes('new card')) {
                // This IS a solution card - find where it ends
                console.log('🔍 Found solution card at solutionSectionEndIndex that pattern missed:', title);
                let cardEndIndex = solutionSectionEndIndex + 1;
                for (let j = solutionSectionEndIndex + 1; j < cleanedLinesArray.length; j++) {
                  const nextLine = cleanedLinesArray[j];
                  if (!nextLine) continue;
                  if (nextLine.trim().match(/^#\s+/)) {
                    cardEndIndex = j;
                    break;
                  }
                  cardEndIndex = j + 1;
                }
                lastSolutionCardEndIndex = cardEndIndex;
                console.log('🔍 Found solution card ends at:', cardEndIndex);
              } else {
                // Not a solution card, but cards exist in original - append at end
                if (maxCardNumber > 0) {
                  console.log('🔍 Cards exist in original but not in cleaned - appending at end');
                  lastSolutionCardEndIndex = cleanedLinesArray.length;
                } else {
                  lastSolutionCardEndIndex = solutionSectionEndIndex;
                  console.log('🔍 No solution cards found, inserting before next section at:', solutionSectionEndIndex);
                }
              }
            } else {
              // Not a header - if cards exist in original, append at end
              if (maxCardNumber > 0) {
                console.log('🔍 Cards exist in original but not in cleaned - appending at end');
                lastSolutionCardEndIndex = cleanedLinesArray.length;
              } else {
                lastSolutionCardEndIndex = solutionSectionEndIndex;
                console.log('🔍 No solution cards found, inserting at solution section end:', solutionSectionEndIndex);
              }
            }
          } else {
            // No line at end - if cards exist in original, append at end
            if (maxCardNumber > 0) {
              console.log('🔍 Cards exist in original but not in cleaned - appending at end');
              lastSolutionCardEndIndex = cleanedLinesArray.length;
            } else {
              lastSolutionCardEndIndex = solutionSectionEndIndex;
              console.log('🔍 No solution cards found, inserting at solution section end:', solutionSectionEndIndex);
            }
          }
        }
      } else {
        // solutionSectionEndIndex >= cleanedLinesArray.length and no cards in original
        lastSolutionCardEndIndex = cleanedLinesArray.length;
        console.log('🔍 Solution section at end, no cards - inserting at end of file:', lastSolutionCardEndIndex);
      }
    }
    
    // Log all headers found in cleaned content for debugging
    const allHeadersInCleaned = cleanedLinesArray
      .map((line, idx) => {
        const match = line.trim().match(/^#\s+(.+)$/);
        return match ? { index: idx, title: match[1].trim() } : null;
      })
      .filter(Boolean);
    
    console.log('📍 Insertion calculation:', {
      solutionSectionEndIndex,
      lastSolutionCardEndIndex,
      newCardTitle,
      newCardNumber,
      cleanedLinesLength: cleanedLinesArray.length,
      previewBeforeInsertion: cleanedLinesArray.slice(Math.max(0, lastSolutionCardEndIndex - 5), lastSolutionCardEndIndex),
      previewAfterInsertion: cleanedLinesArray.slice(lastSolutionCardEndIndex, Math.min(cleanedLinesArray.length, lastSolutionCardEndIndex + 5)),
      lineAtInsertionPoint: cleanedLinesArray[lastSolutionCardEndIndex]?.substring(0, 100),
      allHeadersInCleanedContent: allHeadersInCleaned,
      headersAfterSolution: allHeadersInCleaned.filter(h => h && h.index >= solutionSectionEndIndex)
    });
    
    // Before insertion, restore any missing cards from original content
    // If cards exist in original but not in cleaned, we need to restore them
    if (solutionSectionEndIndex >= 0 && solutionSectionEndIndex >= cleanedLinesArray.length && maxCardNumber > 0) {
      // Cards exist in original content but are missing from cleaned content
      // Find all solution cards in original content and restore them to cleaned content
      const missingCards: Array<{ startIndex: number; endIndex: number; lines: string[] }> = [];
      
      // Find solution cards in original content
      // Start from solutionSectionStartIndex (where "The solution" starts) or solutionSectionEndIndex
      // If solutionSectionEndIndex === lines.length, search from solutionSectionStartIndex
      const searchStartIndex = solutionSectionEndIndex < lines.length ? solutionSectionEndIndex : solutionSectionStartIndex;
      
      for (let i = searchStartIndex; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const headerMatch = line.trim().match(/^#\s+(.+)$/);
        if (headerMatch) {
          const title = headerMatch[1].trim();
          if (newCardPattern.test(line.trim())) {
            // Found a solution card - extract its full content
            const cardStartIndex = i;
            let cardEndIndex = i + 1;
            
            // Find where this card ends (next header or end of file)
            for (let j = i + 1; j < lines.length; j++) {
              const nextLine = lines[j];
              if (!nextLine) continue;
              if (nextLine.trim().match(/^#\s+/)) {
                cardEndIndex = j;
                break;
              }
              cardEndIndex = j + 1;
            }
            
            // Extract the card content (including the header)
            const cardLines = lines.slice(cardStartIndex, cardEndIndex);
            missingCards.push({ startIndex: cardStartIndex, endIndex: cardEndIndex, lines: cardLines });
            console.log('🔧 Found missing card to restore:', title, 'at index', cardStartIndex);
            
            // Move to next iteration (will skip to next header)
            i = cardEndIndex - 1;
          } else {
            // Found a non-solution-card section - stop searching
            break;
          }
        }
      }
      
      // If we didn't find any cards and solutionSectionEndIndex === lines.length, search backwards to find ALL cards
      if (missingCards.length === 0 && solutionSectionEndIndex >= lines.length) {
        console.log('🔧 Searching backwards from end of file for cards to restore...');
        const backwardsCards: Array<{ startIndex: number; endIndex: number; lines: string[] }> = [];
        for (let i = lines.length - 1; i >= solutionSectionStartIndex; i--) {
          const line = lines[i];
          if (!line) continue;
          const headerMatch = line.trim().match(/^#\s+(.+)$/);
          if (headerMatch) {
            const title = headerMatch[1].trim();
            if (newCardPattern.test(line.trim())) {
              // Found a solution card - extract its full content
              const cardStartIndex = i;
              let cardEndIndex = i + 1;
              
              // Find where this card ends (next header or end of file)
              for (let j = i + 1; j < lines.length; j++) {
                const nextLine = lines[j];
                if (!nextLine) continue;
                if (nextLine.trim().match(/^#\s+/)) {
                  cardEndIndex = j;
                  break;
                }
                cardEndIndex = j + 1;
              }
              
              // Extract the card content (including the header)
              const cardLines = lines.slice(cardStartIndex, cardEndIndex);
              backwardsCards.unshift({ startIndex: cardStartIndex, endIndex: cardEndIndex, lines: cardLines }); // unshift to maintain order
              console.log('🔧 Found missing card to restore (backwards search):', title, 'at index', cardStartIndex);
            } else if (title.toLowerCase().includes('solution') && !title.toLowerCase().includes('new card')) {
              // We've reached "The solution" section, stop searching backwards
              break;
            }
          }
        }
        // Add backwards cards to missingCards (they're already in correct order)
        missingCards.push(...backwardsCards);
      }
      
      // Restore missing cards to cleaned content
      if (missingCards.length > 0) {
        console.log('🔧 Restoring missing cards from original content:', missingCards.map(c => c.lines[0]?.trim()));
        
        // Find where "The solution" section ends in cleaned content
        let solutionEndInCleaned = -1;
        for (let i = 0; i < cleanedLinesArray.length; i++) {
          const line = cleanedLinesArray[i];
          const headerMatch = line.trim().match(/^#\s+(.+)$/);
          if (headerMatch) {
            const title = headerMatch[1].trim().toLowerCase();
            if (title === 'the solution' || (title.startsWith('the solution') && !title.includes('cards') && !title.includes('new card'))) {
              // Find where this section ends
              for (let j = i + 1; j < cleanedLinesArray.length; j++) {
                const nextLine = cleanedLinesArray[j];
                if (!nextLine) continue;
                if (nextLine.trim().match(/^#\s+/)) {
                  solutionEndInCleaned = j;
                  break;
                }
                solutionEndInCleaned = j + 1;
              }
              if (solutionEndInCleaned === -1) {
                solutionEndInCleaned = cleanedLinesArray.length;
              }
              break;
            }
          }
        }
        
        // If solution section ends at the end of cleaned content, append missing cards
        if (solutionEndInCleaned >= 0 && solutionEndInCleaned >= cleanedLinesArray.length - 1) {
          // Append missing cards to cleaned content
          missingCards.forEach(card => {
            cleanedLinesArray.push('');
            card.lines.forEach(line => {
              cleanedLinesArray.push(line);
            });
          });
          console.log('✅ Restored missing cards to cleaned content. New length:', cleanedLinesArray.length);
          
          // Update lastSolutionCardEndIndex to point after the last restored card
          lastSolutionCardEndIndex = cleanedLinesArray.length;
        }
      }
    }
    
    // Second pass: build the new content with the card inserted
    // CRITICAL: Use ORIGINAL lines array (from latestProjectContent) as base, not cleanedLinesArray
    // cleanedLinesArray may be missing cards that were in latestProjectContent
    
    // Find where to insert the new card in the ORIGINAL lines array
    // If we found cards, insert after the last one. Otherwise, insert after solution section.
    let actualCardInsertionPoint = lines.length; // Default: end of file
    if (!needsSolutionSection && maxCardNumber > 0) {
      // Find the last "New Card" section in original lines and insert after it
      let lastCardEndIndex = -1;
      for (let i = solutionSectionStartIndex >= 0 ? solutionSectionStartIndex : 0; i < lines.length; i++) {
        const line = lines[i];
        if (!line) continue;
        const headerMatch = line.trim().match(/^#\s+(.+)$/);
        if (headerMatch) {
          const title = headerMatch[1].trim();
          if (newCardPattern.test(line.trim())) {
            // Found a card - find where it ends
            let cardEndIndex = i + 1;
            for (let j = i + 1; j < lines.length; j++) {
              const nextLine = lines[j];
              if (!nextLine) continue;
              if (nextLine.trim().match(/^#\s+/)) {
                cardEndIndex = j;
                break;
              }
              cardEndIndex = j + 1;
            }
            lastCardEndIndex = cardEndIndex; // Update to the last card found
          } else if (title.toLowerCase().includes('solution') && !title.toLowerCase().includes('new card')) {
            // Still in solution section, keep searching
            continue;
          } else {
            // Found a non-card, non-solution section - stop searching
            if (lastCardEndIndex >= 0) {
              break; // Use the last card we found
            }
          }
        }
      }
      if (lastCardEndIndex >= 0) {
        actualCardInsertionPoint = lastCardEndIndex;
        console.log('📍 Found last card in original lines, inserting new card at:', actualCardInsertionPoint);
      } else if (solutionSectionEndIndex >= 0 && solutionSectionEndIndex < lines.length) {
        actualCardInsertionPoint = solutionSectionEndIndex;
        console.log('📍 No cards found, inserting after solution section at:', actualCardInsertionPoint);
      }
    } else if (!needsSolutionSection && solutionSectionEndIndex >= 0 && solutionSectionEndIndex < lines.length) {
      actualCardInsertionPoint = solutionSectionEndIndex;
    }
    
    const solutionSectionInsertionPoint = needsSolutionSection ? actualCardInsertionPoint : -1;
    const cardInsertionPoint = needsSolutionSection ? -1 : actualCardInsertionPoint;
    
    // Build new content from ORIGINAL lines array (which has all cards from latestProjectContent)
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Check if we should insert "The solution" section BEFORE this line
      // If we're creating the solution section, also insert the card immediately after it
      if (needsSolutionSection && !cardInserted && i === solutionSectionInsertionPoint) {
        // Insert "The solution" section
        if (newLines.length > 0 && newLines[newLines.length - 1].trim() !== '') {
          newLines.push('');
        }
        newLines.push('');
        newLines.push('# The solution: A new direction');
        newLines.push('');
        newLines.push('Armed with these insights, we rallied around a new vision: to become the go-to cannabis discovery engine. This meant a complete overhaul of the app\'s core functionality.');
        newLines.push('');
        console.log('✅ Created "The solution" section at line', i);
        
        // Immediately insert the card after the solution section
        newLines.push('');
        newLines.push('');
        const cardHeader = `# ${newCardTitle}`;
        console.log('📝 About to insert card header:', cardHeader, '| newCardTitle:', newCardTitle, '| newCardNumber:', newCardNumber);
        newLines.push(cardHeader);
        const contentLines = newCardContent.split('\n');
        contentLines.forEach(contentLine => {
          newLines.push(contentLine);
        });
        cardInserted = true;
        console.log('📌 Inserted card immediately after solution section at line', i, '| Card header:', cardHeader);
      }
      // Check if we should insert the card BEFORE this line (when solution section already exists)
      else if (!needsSolutionSection && !cardInserted && i === cardInsertionPoint) {
        // Insert the new card BEFORE this line (which is the next section or end of file)
        // Ensure we have proper spacing
        if (newLines.length > 0 && newLines[newLines.length - 1].trim() !== '') {
          newLines.push(''); // Add blank line separator
        }
        newLines.push(''); // Add second blank line
        // CRITICAL: Add the new card header FIRST - this creates a new markdown section
        const cardHeader = `# ${newCardTitle}`;
        console.log('📝 About to insert card header:', cardHeader, '| newCardTitle:', newCardTitle, '| newCardNumber:', newCardNumber);
        newLines.push(cardHeader);
        // Add the new card content lines AFTER the header
        const contentLines = newCardContent.split('\n');
        contentLines.forEach(contentLine => {
          newLines.push(contentLine);
        });
        cardInserted = true;
        console.log('📌 Inserted card at line', i, '| Insertion point:', cardInsertionPoint, '| Solution section ends at:', solutionSectionEndIndex, '| Card header:', cardHeader);
      }
      
      // Add the current line
      newLines.push(line);
    }
    
    // If we need to insert solution section at end of file
    if (needsSolutionSection && solutionSectionInsertionPoint >= lines.length && !cardInserted) {
      if (newLines.length > 0 && newLines[newLines.length - 1].trim() !== '') {
        newLines.push('');
      }
      newLines.push('');
      newLines.push('# The solution: A new direction');
      newLines.push('');
      newLines.push('Armed with these insights, we rallied around a new vision: to become the go-to cannabis discovery engine. This meant a complete overhaul of the app\'s core functionality.');
      newLines.push('');
      console.log('✅ Created "The solution" section at end of file');
      
      // Immediately insert the card after the solution section
      newLines.push('');
      newLines.push('');
      newLines.push(`# ${newCardTitle}`);
      const contentLines = newCardContent.split('\n');
      contentLines.forEach(contentLine => {
        newLines.push(contentLine);
      });
      cardInserted = true;
      console.log('✅ Card inserted immediately after solution section at end of file:', newCardTitle);
    }
    // If we haven't inserted the card yet and insertion point is at end of file (solution section already exists)
    else if (!needsSolutionSection && !cardInserted && cardInsertionPoint >= lines.length) {
      // Insert at the end
      if (newLines.length > 0 && newLines[newLines.length - 1].trim() !== '') {
        newLines.push('');
      }
      newLines.push('');
      newLines.push(`# ${newCardTitle}`);
      const contentLines = newCardContent.split('\n');
      contentLines.forEach(contentLine => {
        newLines.push(contentLine);
      });
      cardInserted = true;
      console.log('✅ Card inserted at end of file:', newCardTitle);
    }
    
    // Final fallback: If we still haven't inserted (shouldn't happen, but safety check)
    if (!cardInserted) {
      // Ensure we have proper spacing
      if (newLines.length > 0 && newLines[newLines.length - 1].trim() !== '') {
        newLines.push(''); // Add blank line separator
      }
      newLines.push(''); // Add second blank line
      // Add the new card header FIRST
      newLines.push(`# ${newCardTitle}`);
      // Add the new card content lines AFTER the header
      const contentLines = newCardContent.split('\n');
      contentLines.forEach(contentLine => {
        newLines.push(contentLine);
      });
      console.log('⚠️ Fallback: Card inserted at end (should not happen)', newCardTitle);
    }
    
    const newContent = newLines.join('\n');
    console.log('✅ Adding new card after solution section:', newCardTitle);
    console.log('📝 Solution section ends at line:', solutionSectionEndIndex, '| Total lines:', cleanedLinesArray.length);
    console.log('📝 Card inserted:', cardInserted);
    console.log('📝 newCardTitle:', newCardTitle, '| newCardNumber:', newCardNumber);
    // Log a preview of the content around the insertion point
    const previewStart = Math.max(0, Math.min(solutionSectionEndIndex - 2, cleanedLinesArray.length));
    const previewEnd = Math.min(cleanedLinesArray.length, solutionSectionEndIndex + 5);
    console.log('📝 Content preview around insertion:', cleanedLinesArray.slice(previewStart, previewEnd).join('\n'));
    
    // Verify the new content contains the correct card header
    const hasCorrectCardHeader = newContent.includes(`# ${newCardTitle}`);
    const hasWrongHeader = newContent.match(/# The solution: A new direction/g)?.length || 0;
    console.log('🔍 Content verification:', { 
      hasCorrectCardHeader, 
      hasWrongHeader, 
      duplicateSolutionHeaders: hasWrongHeader > 1,
      newContentPreview: newContent.split('\n').slice(Math.max(0, newContent.split('\n').length - 20)).join('\n')
    });
    
    if (!hasCorrectCardHeader) {
      console.error('❌ ERROR: New content does not contain the correct card header!', { newCardTitle, newContentPreview: newContent.slice(0, 500) });
    }
    
    if (hasWrongHeader > 1) {
      console.warn('⚠️ WARNING: Content has duplicate solution headers!', { count: hasWrongHeader });
    }
    
    onContentUpdate(newContent);
  };

  const removeCard = (sectionTitle: string, sectionId: string) => {
    if (!onContentUpdate) {
      console.error('No onContentUpdate callback provided');
      return;
    }

    if (!confirm(`Are you sure you want to remove "${sectionTitle}"?\n\nThis action cannot be undone.`)) {
      return;
    }

    // CRITICAL: Use latestProjectContent as the base, not content
    // content is cleaned/filtered and may be missing cards, but latestProjectContent has all saved cards
    const contentToEdit = latestProjectContent || content;
    console.log('🗑️ Removing card:', sectionTitle, '| Using:', latestProjectContent ? 'latestProjectContent (has all cards)' : 'content (may be missing cards)');

    const newContent = serializePanelDocument(removePanel(readPanelDocument(contentToEdit), sectionId));
    onContentUpdate(newContent);
  };

  const moveSectionUp = (sectionTitle: string, sectionId: string) => {
    
    if (onMoveMarkdownSection) {
      onMoveMarkdownSection(contentPanelKey(sectionId), 'up', sectionsWithInserts.filter(item => item.type !== 'sidebar').map(item => item.id ? contentPanelKey(item.id) : item.title));
    } else {
      console.error('❌ No onMoveMarkdownSection callback provided');
    }
  };

  const moveSectionDown = (sectionTitle: string, sectionId: string) => {
    
    if (onMoveMarkdownSection) {
      onMoveMarkdownSection(contentPanelKey(sectionId), 'down', sectionsWithInserts.filter(item => item.type !== 'sidebar').map(item => item.id ? contentPanelKey(item.id) : item.title));
    } else {
      console.error('❌ No onMoveMarkdownSection callback provided');
    }
  };

  const parseSections = () => {
    const contentToParse = latestProjectContent || content;
    return readPanelDocument(contentToParse).panels.map(panel => ({ id: panel.id, title: panel.title, content: panel.body, panelType: panel.type }));
  };

  // Parse subsections with h2 headers (## Name)
  const parseSubsections = (content: string) => {
    const lines = content.split('\n');
    const items: Array<{ name: string; content: string }> = [];
    let currentItem: { name: string; content: string } | null = null;

    lines.forEach((line) => {
      const trimmed = line.trim();
      const headingMatch = trimmed.match(/^##+\s+(.+)$/);
      if (headingMatch) {
        if (currentItem) {
          items.push(currentItem);
        }
        currentItem = { name: headingMatch[1].trim(), content: '' };
      } else if (currentItem) {
        currentItem.content += line + '\n';
      }
    });

    if (currentItem) {
      items.push(currentItem);
    }

    return items;
  };

  const extractFeatureCards = (content: string = '') => {
    // Only real ## headings are cards. Prose (a renamed Results section) must
    // not become a fake single card or get dropped as empty.
    const blocks = content
      .split(/\n(?=##+\s)/)
      .map(block => block.trim())
      .filter(block => /^##+\s+\S/.test(block));

    return blocks.map(block => {
      const [headingLine, ...rest] = block.split('\n');
      const title = headingLine.replace(/^##+\s*/, '').trim();
      const description = rest.join('\n').trim();
      return {
        title,
        description,
      };
    }).filter(card => {
      const placeholderPatterns = [
        /add content for/i,
        /you can use markdown/i,
        /bullet points/i,
        /\*\*bold text\*\*/i,
        /\*italic text\*/i
      ];
      return placeholderPatterns.every(pattern => !pattern.test(card.description));
    });
  };

  // Alias for backwards compatibility
  const parseCompetitiveAnalysis = parseSubsections;

  const isKeyFeaturesSection = (section: { title: string; content: string; panelType?: string }) => {
    if (section.panelType) return section.panelType === "key-features";
    if (!section?.title) return false;

    const titleLower = section.title.toLowerCase();

    const excludedByTitle = [
      'competitive analysis',
      'competitive landscape',
      'competitor',
      'research insights',
      'research',
      'overview',
      'challenge',
      'my role',
      'solution',
      'decision',
      'result',
      'looking ahead',
      'evaluation',
    ];

    if (excludedByTitle.some(keyword => titleLower.includes(keyword))) {
      return false;
    }

    const titleKeywords = [
      'key feature',
      'project phase',
      'project phases',
      'project milestone',
      'milestone',
      'pillar',
      'highlight',
      'capability'
    ];

    if (titleKeywords.some(keyword => titleLower.includes(keyword))) {
      return true;
    }

    return false;
  };

  const contentSource = latestProjectContent || content;
  console.log('📝 Content preview (first 1200 chars):', contentSource?.slice(0, 1200));

  const sections = parseSections();

  console.log('📋 Section titles:', sections.map(s => s.title));

  // Filter out sidebar sections - they will be rendered separately in the sidebar
  // Also filter out empty sections when not in edit mode
  const regularSections = sections.filter(s => {
    // Check if this is a sidebar section
    const isSidebarSection = s.title === "Impact" || 
                            s.title === "Tools" ||
                            s.title === "At a glance" || 
                            s.title === "Tech stack";
    
    
    if (isSidebarSection && s.panelType !== "key-features") return false;
    
    // In edit mode, show all sections (even empty ones)
    if (isEditMode) return true;
    
    // In preview mode, only show sections with content
    const hasContent = s.content && s.content.trim().length > 0;
    return hasContent;
  });

  // Find key section indices
  const overviewIndex = regularSections.findIndex(s => s.title === "Overview");
  const isPrimarySolutionTitle = (title: string) => {
    const titleLower = title.toLowerCase();
    return titleLower === "the solution" || (titleLower.startsWith("the solution") && !titleLower.includes("card"));
  };
  const solutionIndex = regularSections.findIndex(s => isPrimarySolutionTitle(s.title));
  
  const isSolutionCardSection = (section: { title: string; content: string; panelType?: string }, index: number) => {
    if (solutionCardsPosition == null || solutionIndex === -1 || index <= solutionIndex) return false;

    const titleLower = section.title.toLowerCase();
    if (isKeyFeaturesSection(section)) return false;
    if (titleLower.includes("research")) return false;
    if (titleLower.includes("competitive") || titleLower.includes("competitor")) return false;
    if (titleLower.includes("my role") || titleLower.includes("role & impact")) return false;
    if (titleLower.includes("overview")) return false;
    if (titleLower.includes("challenge")) return false;
    if (titleLower.includes("solution") && !titleLower.includes("cards")) return false;
    if (titleLower.includes("decision")) return false;
    if (titleLower.includes("result")) return false;
    if (titleLower.includes("insight")) return false;
    if (titleLower.includes("looking ahead")) return false;
    if (titleLower.includes("evaluation")) return false;
    if (section.panelType === "before-after" || titleLower === "before and after") return false;
    if (titleLower.includes("process")) return false;
    if (titleLower.includes("ui detail")) return false;

    return true;
  };
  
  const afterSolutionRaw = regularSections.filter((s, index) => isSolutionCardSection(s, index));
  
  // Filter out specific sections we don't want in the grid
  // "Key features" is already excluded above, but add it here too for safety
  // Also exclude "Research insights" and "The solution" sections as they should be decorative cards, not solution cards
  const excludedSections = [
    "Key takeaway",
    "Design team",
    "Business and consumer impact",
    "Key features",
    "Project phases", // Also exclude when Key features is renamed
    "Research insights",
    "Research", // Also exclude when Research insights is renamed
    "Insights",
    "The solution"
  ];
  const afterSolution = afterSolutionRaw.filter(section => {
    const titleLower = section.title.toLowerCase();
    return !excludedSections.some(excluded => {
      const excludedLower = excluded.toLowerCase();
      return titleLower.includes(excludedLower) || excludedLower.includes(titleLower);
    });
  });

  const afterSolutionIndexes = new Set(
    regularSections
      .map((section, index) => (afterSolution.includes(section) ? index : -1))
      .filter((index) => index >= 0),
  );
  const beforeSolution = regularSections.filter((_, index) => !afterSolutionIndexes.has(index));
  
  console.log('🔍 Solution Cards Filtering:', {
    solutionIndex,
    totalSections: regularSections.length,
    afterSolutionRawCount: afterSolutionRaw.length,
    afterSolutionCount: afterSolution.length,
    afterSolutionRawTitles: afterSolutionRaw.map(s => s.title),
    afterSolutionTitles: afterSolution.map(s => s.title),
    allRegularSectionTitles: regularSections.map(s => s.title)
  });
  
  // Build sections array with insertable items using configurable positions
  let sectionsWithInserts: Array<{ id?: string; panelType?: string; title: string; content: string; type?: 'section' | 'gallery' | 'sidebar' }> = [];
  
  type SectionRow = {
    id?: string;
    panelType?: string;
    title: string;
    content: string;
    type: "section" | "gallery" | "sidebar";
    position: number;
  };

  // Create a list of all items with their positions (beforeSolution only — galleries spliced next)
  const items: SectionRow[] = [
    ...beforeSolution.map((s, idx) => ({ ...s, type: "section" as const, position: idx })),
  ];
  
  // Gallery positions from ProjectDetail index the FULL section list + galleries.
  // `items` here is only `beforeSolution` — map each gallery to the correct splice index.
  const hasSolutionCardsSlot =
    (afterSolution.length > 0 || isEditMode) && solutionCardsPosition != null;

  const sectionTitlesFlat = regularSections
    .filter((s) => !SIDEBAR_SECTION_TITLES.has(s.title))
    .map((s) => s.title);

  let solutionCardsPositionForMerge: number | null = solutionCardsPosition ?? null;
  if (hasSolutionCardsSlot && solutionCardsPositionForMerge != null) {
    const solutionSectionIndex = sectionTitlesFlat.findIndex((title) => {
      const t = title.toLowerCase();
      return (
        t.includes("the solution") &&
        (t.includes("new direction") || t === "the solution")
      );
    });
    if (solutionSectionIndex >= 0) {
      solutionCardsPositionForMerge = solutionSectionIndex + 1;
    }
  }

  const visibleUnifiedGalleries = (unifiedGallerySections || []).filter((s) => s.visible);
  const useUnifiedGalleries = visibleUnifiedGalleries.length > 0 && Boolean(renderUnifiedGallery);

  const galleryPositionOpts = {
    projectImagesPosition: projectImagesPosition ?? 2,
    videosPosition: videosPosition ?? 998,
    flowDiagramsPosition: flowDiagramsPosition ?? 1000,
    solutionCardsPosition: solutionCardsPositionForMerge,
    hasImageSlot: useUnifiedGalleries ? false : Boolean(imageGallerySlot),
    hasVideoSlot: useUnifiedGalleries ? false : Boolean(videoSlot),
    hasFlowSlot: useUnifiedGalleries ? false : Boolean(flowDiagramSlot),
    hasSolutionCardsSlot: Boolean(hasSolutionCardsSlot),
  };

  // Use saved gallery positions directly. These are authored from the editor as the
  // source-of-truth ordering and should not be remapped through a reduced section list.
  const clampInsertPos = (pos: number | null | undefined) =>
    Math.min(Math.max(0, Number(pos ?? 0)), beforeSolution.length);

  const effectiveImagePos = !useUnifiedGalleries && imageGallerySlot ? clampInsertPos(projectImagesPosition ?? 2) : 0;
  const effectiveVideosPos = !useUnifiedGalleries && videoSlot ? clampInsertPos(videosPosition ?? 998) : 0;
  const effectiveFlowPos = !useUnifiedGalleries && flowDiagramSlot ? clampInsertPos(flowDiagramsPosition ?? 1000) : 0;
  const effectiveSolutionCardsPos = hasSolutionCardsSlot
    ? clampInsertPos(solutionCardsPositionForMerge)
    : 0;

  // Collect insertions and apply in DESCENDING position order (matches ProjectDetail)
  const insertions: Array<{
    pos: number;
    item: { title: string; content: string; type: "section" | "gallery" | "sidebar"; position: number };
  }> = [];

  if (useUnifiedGalleries) {
    const galleriesByPos = new Map<number, CaseStudyGallerySection[]>();
    for (const gallerySection of visibleUnifiedGalleries) {
      const pos = clampInsertPos(gallerySection.position);
      const bucket = galleriesByPos.get(pos) ?? [];
      bucket.push(gallerySection);
      galleriesByPos.set(pos, bucket);
    }

    const sortedPositions = [...galleriesByPos.keys()].sort((a, b) => b - a);
    for (const pos of sortedPositions) {
      const galleriesAtPos = galleriesByPos.get(pos) ?? [];
      // Insert in reverse so the first gallery in layout stays first after equal-position splices.
      for (let i = galleriesAtPos.length - 1; i >= 0; i -= 1) {
        const gallerySection = galleriesAtPos[i];
        insertions.push({
          pos,
          item: {
            title: gallerySectionKey(gallerySection.id),
            content: "",
            type: "gallery" as const,
            position: pos,
          },
        });
      }
    }
  } else {
  if (imageGallerySlot) {
    insertions.push({
      pos: effectiveImagePos,
      item: {
        title: "__PROJECT_IMAGES__",
        content: "",
        type: "gallery" as const,
        position: effectiveImagePos,
      },
    });
  }

  if (videoSlot) {
    insertions.push({
      pos: effectiveVideosPos,
      item: {
        title: "__VIDEOS__",
        content: "",
        type: "gallery" as const,
        position: effectiveVideosPos,
      },
    });
  }

  if (flowDiagramSlot) {
    insertions.push({
      pos: effectiveFlowPos,
      item: {
        title: "__FLOW_DIAGRAMS__",
        content: "",
        type: "gallery" as const,
        position: effectiveFlowPos,
      },
    });
  }
  }

  if (hasSolutionCardsSlot) {
    insertions.push({
      pos: effectiveSolutionCardsPos,
      item: {
        title: "__SOLUTION_CARDS__",
        content: "",
        type: "gallery" as const,
        position: effectiveSolutionCardsPos,
      },
    });
  }

  insertions.sort((a, b) => b.pos - a.pos);

  for (const insertion of insertions) {
    items.splice(Math.min(insertion.pos, items.length), 0, insertion.item);
  }
  
  // Add sidebars (always after Overview for mobile)
  if (overviewIndex >= 0 && atAGlanceSidebar) {
    items.splice(overviewIndex + 1, 0, { 
      title: '__AT_A_GLANCE__', 
      content: '', 
      type: 'sidebar' as const,
      position: overviewIndex + 1
    });
  }
  
  if (overviewIndex >= 0 && impactSidebar) {
    // Insert impact after at-a-glance if present, otherwise after overview
    const insertPos = atAGlanceSidebar ? overviewIndex + 2 : overviewIndex + 1;
    items.splice(insertPos, 0, { 
      title: '__IMPACT__', 
      content: '', 
      type: 'sidebar' as const,
      position: insertPos
    });
  }
  
  sectionsWithInserts = items;

  return (
    <div className="space-y-24">
      {/* Render sections before "The Solution" normally */}
      {sectionsWithInserts.map((section, index) => {
        // Render At a Glance sidebar (mobile only)
        if (section.title === '__AT_A_GLANCE__') {
          return (
            <div key="at-a-glance-mobile" className="lg:hidden">
              {atAGlanceSidebar}
            </div>
          );
        }
        
        // Render unified gallery section
        const unifiedGalleryId = parseGallerySectionKey(section.title);
        if (unifiedGalleryId && renderUnifiedGallery) {
          const gallerySection = visibleUnifiedGalleries.find((g) => g.id === unifiedGalleryId);
          if (!gallerySection) return null;
          const layoutKeys = sectionsWithInserts.filter(item => item.type !== 'sidebar').map((item) => item.id ? contentPanelKey(item.id) : item.title);
          const galleryLayoutIndex = layoutKeys.indexOf(section.title);
          return (
            <div key={section.title} className="relative">
              {isEditMode && onMoveUnifiedGallery && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 mb-6 bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 backdrop-blur-sm"
                >
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveUnifiedGallery(unifiedGalleryId, 'up', layoutKeys, galleryLayoutIndex)}
                      disabled={galleryLayoutIndex <= 0}
                      className="rounded-full p-2"
                      title="Move gallery up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveUnifiedGallery(unifiedGalleryId, 'down', layoutKeys, galleryLayoutIndex)}
                      disabled={galleryLayoutIndex >= layoutKeys.length - 1}
                      className="rounded-full p-2"
                      title="Move gallery down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                      🖼️ {gallerySection.title}
                    </span>
                  </div>
                  {onRemoveUnifiedGallery && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => onRemoveUnifiedGallery(unifiedGalleryId)}
                      className="rounded-full"
                    >
                      Remove
                    </Button>
                  )}
                </motion.div>
              )}
              {renderUnifiedGallery(gallerySection)}
            </div>
          );
        }

        // Render Project Images gallery with move buttons
        if (section.title === '__PROJECT_IMAGES__') {
          return (
            <div key="project-images-gallery" className="relative">
              {isEditMode && onMoveProjectImages && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 mb-6 bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 backdrop-blur-sm"
                >
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveProjectImages('up')}
                      disabled={actualPositions ? actualPositions.projectImages === 0 : projectImagesPosition === 0}
                      className="rounded-full p-2"
                      title="Move Project Images section up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveProjectImages('down')}
                      disabled={actualPositions ? actualPositions.projectImages >= (actualPositions.total - 1) : projectImagesPosition >= totalSections - 1}
                      className="rounded-full p-2"
                      title="Move Project Images section down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                      🖼️ Project Images Gallery
                    </span>
                  </div>
                  {onRemoveProjectImages && (
                    <Button size="sm" variant="destructive" onClick={() => onRemoveProjectImages()} className="rounded-full">Remove</Button>
                  )}
                </motion.div>
              )}
              {imageGallerySlot}
            </div>
          );
        }
        
        // Render Videos gallery with move buttons
        if (section.title === '__VIDEOS__') {
          return (
            <div key="videos-gallery" className="relative">
              {isEditMode && onMoveVideos && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 mb-6 bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 backdrop-blur-sm"
                >
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveVideos('up')}
                      disabled={actualPositions ? actualPositions.videos === 0 : videosPosition === 0}
                      className="rounded-full p-2"
                      title="Move Videos section up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveVideos('down')}
                      disabled={actualPositions ? actualPositions.videos >= (actualPositions.total - 1) : videosPosition >= totalSections - 1}
                      className="rounded-full p-2"
                      title="Move Videos section down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                      📹 Videos Gallery
                    </span>
                  </div>
                  {onRemoveVideos && (
                    <Button size="sm" variant="destructive" onClick={() => onRemoveVideos()} className="rounded-full">Remove</Button>
                  )}
                </motion.div>
              )}
              {videoSlot}
            </div>
          );
        }
        
        // Render Flow Diagrams gallery with move buttons
        if (section.title === '__FLOW_DIAGRAMS__') {
          return (
            <div key="flow-diagrams-gallery" className="relative">
              {isEditMode && onMoveFlowDiagrams && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 mb-6 bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 backdrop-blur-sm"
                >
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveFlowDiagrams('up')}
                      disabled={actualPositions ? actualPositions.flowDiagrams === 0 : flowDiagramsPosition === 0}
                      className="rounded-full p-2"
                      title="Move Flow Diagrams section up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveFlowDiagrams('down')}
                      disabled={actualPositions ? actualPositions.flowDiagrams >= (actualPositions.total - 1) : flowDiagramsPosition >= totalSections - 1}
                      className="rounded-full p-2"
                      title="Move Flow Diagrams section down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                      📊 Flow Diagrams Gallery
                    </span>
                  </div>
                  {onRemoveFlowDiagrams && (
                    <Button size="sm" variant="destructive" onClick={() => onRemoveFlowDiagrams()} className="rounded-full">Remove</Button>
                  )}
                </motion.div>
              )}
              {flowDiagramSlot}
            </div>
          );
        }
        
        // Render Impact sidebar (mobile only)
        if (section.title === '__IMPACT__') {
          return (
            <div key="impact-mobile" className="lg:hidden">
              {impactSidebar}
            </div>
          );
        }
        
        // Render Solution Cards grid
        if (section.title === '__SOLUTION_CARDS__') {
          return (
            <div key="solution-cards-grid" className="-mt-16">
              {/* Move buttons for entire grid section - only in edit mode */}
              {isEditMode && onMoveSolutionCards && (
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-3 mb-6 bg-purple-500/10 border border-purple-500/30 rounded-xl p-3 backdrop-blur-sm"
                >
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveSolutionCards('up')}
                      disabled={actualPositions ? actualPositions.solutionCards === 0 : solutionCardsPosition === 0}
                      className="rounded-full p-2"
                      title="Move cards section up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onMoveSolutionCards('down')}
                      disabled={(() => {
                        if (!actualPositions || actualPositions.total === 0) return false;
                        if (actualPositions.solutionCards === -1) return false; // Not found, allow movement
                        // Allow movement if there's at least one section after it
                        // Only disable if it's truly at the absolute last position with no way to move
                        return actualPositions.solutionCards >= actualPositions.total;
                      })()}
                      className="rounded-full p-2"
                      title="Move cards section down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-semibold text-purple-900 dark:text-purple-100">
                      💡 Solution Cards Grid
                    </span>
                  </div>
                  {onRemoveSolutionCards && (
                    <Button size="sm" variant="destructive" onClick={() => onRemoveSolutionCards()} className="rounded-full">Remove</Button>
                  )}
                </motion.div>
              )}
              
              {/* Add Card button - Always show in edit mode */}
              {isEditMode && (
                <div className="mb-6 flex justify-end">
                  <Button
                    onClick={addNewCard}
                    variant="outline"
                    size="sm"
                    className="rounded-full shadow-lg"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add New Card
                  </Button>
                </div>
              )}
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {afterSolution.length > 0 ? afterSolution.map((cardSection, gridIndex) => {
                const config = getSectionConfig(cardSection.title);
                
                const isExpanded = expandedCards.has(gridIndex);
                
                // Create preview (first 4 lines to show title + bullets)
                const contentLines = cardSection.content.trim().split('\n').filter(line => line.trim());
                const previewLines = contentLines.slice(0, 4);
                const previewContent = previewLines.join('\n');
                const hasMore = contentLines.length > 4;

                return (
                  <motion.div
                    key={gridIndex}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.7 + gridIndex * 0.1 }}
                    whileHover={{ 
                      y: -6,
                      transition: { 
                        type: "spring", 
                        stiffness: 300, 
                        damping: 20 
                      }
                    }}
                    className="relative p-6 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-2xl border border-border/20 shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden group"
                  >
                    {/* Gradient glow on hover */}
                    <motion.div
                      className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                      style={{
                        background: `radial-gradient(circle at 50% 50%, ${portfolioAccentGlowFromGradient(config?.gradient)}, transparent 70%)`,
                      }}
                    />

                    {/* Content */}
                    <div className="relative z-10 flex flex-col">
                      {/* Header with Edit, Remove, and Move buttons */}
                      <div className="mb-4 flex items-center justify-between gap-2">
                        {isEditMode && editingSection === cardSection.id ? (
                          <div className="flex-1">
                            <label className="block text-xs font-medium mb-2">Card Title</label>
                            <Input
                              value={editedSectionTitle}
                              onChange={(e) => setEditedSectionTitle(e.target.value)}
                              className="text-lg font-bold"
                              placeholder="Card title..."
                            />
                          </div>
                        ) : (
                          <h3 className="case-study-card-title text-lg flex-1">{cardSection.title}</h3>
                        )}
                        {isEditMode && editingSection !== cardSection.id && (
                          <div className="flex gap-1.5">
                            {/* Move up/down arrows */}
                            {gridIndex > 0 && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => moveSectionUp(cardSection.title, cardSection.id!)}
                                className="rounded-full p-2"
                                title="Move card up"
                              >
                                <ArrowUp className="w-4 h-4" />
                              </Button>
                            )}
                            {gridIndex < afterSolution.length - 1 && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => moveSectionDown(cardSection.title, cardSection.id!)}
                                className="rounded-full p-2"
                                title="Move card down"
                              >
                                <ArrowDown className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => startEditingSection(cardSection.title, cardSection.content, cardSection.id!)}
                              className="rounded-full"
                            >
                              <Edit2 className="w-3 h-3 mr-1" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => removeCard(cardSection.title, cardSection.id!)}
                              className="rounded-full"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Card content */}
                      {isEditMode && editingSection === cardSection.id ? (
                        <div className="space-y-4">
                          <div>
                            <label className="block text-xs font-medium mb-2">Card Content</label>
                            <Textarea
                              value={editedSectionContent}
                              onChange={(e) => setEditedSectionContent(e.target.value)}
                              className="min-h-[200px] font-mono text-sm"
                              placeholder="Add content here... (Markdown supported)"
                            />
                          </div>
                          <div className="flex gap-2 justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={cancelSectionEdit}
                            >
                              <X className="w-4 h-4 mr-2" />
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              onClick={() => saveSectionEdit(cardSection.title)}
                            >
                              <Save className="w-4 h-4 mr-2" />
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          {/* Preview content - always visible */}
                          <div className="text-muted-foreground text-sm mb-2">
                            <MarkdownRenderer content={previewContent} variant="compact" />
                          </div>
                          
                          {/* Expanded content - conditionally visible */}
                          {hasMore && (
                            <motion.div
                              initial={false}
                              animate={{
                                height: isExpanded ? "auto" : 0,
                                opacity: isExpanded ? 1 : 0,
                                marginTop: isExpanded ? 12 : 0
                              }}
                              transition={{ duration: 0.3, ease: "easeInOut" }}
                              className="overflow-hidden"
                            >
                              <div className="text-muted-foreground text-sm">
                                <MarkdownRenderer content={contentLines.slice(4).join('\n')} variant="compact" />
                              </div>
                            </motion.div>
                          )}
                          
                          {/* Show more/less button */}
                          {hasMore && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleCard(gridIndex);
                                e.currentTarget.blur();
                              }}
                              className="mt-3 flex items-center gap-1 text-sm font-medium transition-all relative cursor-pointer hover:translate-x-0.5"
                            >
                              <motion.span
                                className="inline-block"
                                animate={{
                                  backgroundImage: [
[...PORTFOLIO_ANIMATED_BORDER_GRADIENTS]
                                  ],
                                }}
                                transition={{
                                  duration: 8,
                                  repeat: Infinity,
                                  ease: "linear",
                                }}
                                style={{
                                  backgroundClip: "text",
                                  WebkitBackgroundClip: "text",
                                  WebkitTextFillColor: "transparent",
                                }}
                              >
                                {isExpanded ? "Show less" : "Show more"}
                              </motion.span>
                              {isExpanded ? (
                                <ChevronUp className={`w-4 h-4 ${config?.iconColor || 'text-blue-500'}`} />
                              ) : (
                                <ChevronDown className={`w-4 h-4 ${config?.iconColor || 'text-blue-500'}`} />
                              )}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </motion.div>
                );
                }) : (
                  // Empty state - show message in edit mode
                  isEditMode && (
                    <div className="col-span-full text-center py-8 text-muted-foreground border border-dashed border-border/30 rounded-2xl">
                      <p className="text-sm">No solution cards yet. Click "Add New Card" above to create one.</p>
                    </div>
                  )
                )}
              </div>
            </div>
          );
        }
        
        const config = getSectionConfig(section.title);
        const truncationId = section.id || section.title;
        const truncationSetting = sectionPositions[`__CARD_TRUNCATION__:${truncationId}`];
        const truncateCards = truncationSetting === undefined
          ? !section.title.toLowerCase().includes("my role")
          : truncationSetting === 1;
        const truncationControl = isEditMode && onCardTruncationChange && (
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground">Card text</span>
            {[{ enabled: true, label: "Truncate" }, { enabled: false, label: "Show all" }].map((option) => (
              <Button
                key={option.label}
                size="sm"
                variant={truncateCards === option.enabled ? "default" : "outline"}
                aria-pressed={truncateCards === option.enabled}
                onClick={() => onCardTruncationChange(truncationId, option.enabled)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        );


        // Special handling for My role & impact section (also matches "My role")
        if (section.panelType !== "key-features" && section.title.toLowerCase().includes("my role")) {
          
          // Parse subsections (## Leadership, ## Design, ## Research, etc.)
          const subsectionRegex = /## (.+?)(?=\n##|\n#|$)/gs;
          const subsections: Array<{ title: string; content: string }> = [];
          let match;
          
          while ((match = subsectionRegex.exec(section.content)) !== null) {
            const title = (match[1] || '').split('\n')[0].trim();
            const content = (match[1] || '').substring(title.length).trim();
            // Add section even if content is empty - we'll handle it in rendering
            subsections.push({ title, content: content || '(No content yet - add bullets in edit mode)' });
          }
          
          
          // Icon mapping for specific subsection names
          const iconMap: Record<string, any> = {
            'Leadership': Users,
            'Design': Rocket,
            'Research': Lightbulb,
            'Strategy': Target,
            'Innovation': Award
          };
          
          const colorMap: Record<string, string> = {
            'Leadership': "text-purple-600 dark:text-purple-400",
            'Design': "text-blue-600 dark:text-blue-400",
            'Research': "text-pink-600 dark:text-pink-400",
            'Strategy': "text-green-600 dark:text-green-400",
            'Innovation': "text-yellow-600 dark:text-yellow-400"
          };
          
          // Determine which card has the most content (will go on top)
          const cardSizes = subsections.map((sub, idx) => ({
            index: idx,
            size: sub.content.length
          }));
          cardSizes.sort((a, b) => b.size - a.size);
          const largestCardIndex = cardSizes[0]?.index ?? 0;

          // Split cards: largest first, then remaining
          const largestCard = subsections[largestCardIndex];
          const otherCards = subsections.filter((_, idx) => idx !== largestCardIndex);

          // Helper function to render a single card
          const renderRoleCard = (subsection: { title: string; content: string }, cardKey: string) => {
            if (truncateCards) {
              const roleKey = 10000 + subsections.indexOf(subsection);
              return (
                <KeyDecisionCard
                  key={cardKey}
                  title={subsection.title}
                  body={subsection.content.trim()}
                  clampLines={3}
                  gradient={portfolioSectionGradientAt(6)}
                  isExpanded={expandedCards.has(roleKey)}
                  onToggle={() => toggleCard(roleKey)}
                />
              );
            }
            const SubIcon = iconMap[subsection.title] || Target;
            const iconColor = colorMap[subsection.title] || "text-blue-600 dark:text-blue-400";
            
            return (
              <motion.div
                key={cardKey}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                whileHover={{ 
                  y: -8, 
                  scale: 1.01,
                  transition: { 
                    type: "spring", 
                    stiffness: 400, 
                    damping: 25 
                  }
                }}
                className="relative p-6 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-2xl border border-border/20 shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden group"
                style={{
                  transform: 'translateZ(0)',
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* Animated decorative curved line */}
                <svg
                  className="absolute right-0 top-0 h-full w-[35%] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                  viewBox="0 0 100 200"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <motion.path
                    d="M60,-20 Q70,30 75,80 Q80,130 85,180"
                    fill="none"
                    stroke={portfolioAccentFromGradient(iconColor)}
                    strokeWidth="18"
                    strokeLinecap="round"
                    className="group-hover:animate-[drawLine_2s_ease-in-out_forwards]"
                    style={{
                      opacity: 0,
                      strokeDasharray: 1000,
                      strokeDashoffset: 1000,
                    }}
                  />
                </svg>

                {/* Bouncy decorative dots */}
                {[
                  { x: '75%', y: '20%', size: 6, delay: 0 },
                  { x: '85%', y: '45%', size: 5, delay: 0.1 },
                  { x: '80%', y: '75%', size: 7, delay: 0.2 },
                  { x: '90%', y: '30%', size: 5, delay: 0.15 },
                  { x: '78%', y: '60%', size: 6, delay: 0.25 },
                ].map((dot, dotIndex) => (
                  <motion.div
                    key={dotIndex}
                    className="absolute rounded-full pointer-events-none opacity-0 scale-0 group-hover:animate-[bounceDot_1.5s_ease-out_forwards]"
                    style={{
                      left: dot.x,
                      top: dot.y,
                      width: `${dot.size}px`,
                      height: `${dot.size}px`,
                      background: portfolioAccentFromGradient(iconColor),
                      boxShadow: `0 0 ${dot.size * 2}px ${portfolioAccentAlpha(25)}`,
                      animationDelay: `${dot.delay}s`,
                    }}
                  />
                ))}

                {/* Gradient glow effect on hover */}
                <motion.div
                  className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                  style={{
                    background: `radial-gradient(circle at 50% 50%, ${portfolioAccentGlowFromGradient(iconColor)}, transparent 70%)`,
                  }}
                />

                {/* Content with z-depth */}
                <div className="relative z-10 flex flex-col">
                  {/* Header */}
                  <div
                    className={cn(
                      "flex items-center mb-4 min-w-0",
                      caseStudyDecorativeIcons && "gap-3"
                    )}
                  >
                    {caseStudyDecorativeIcons && (
                      <motion.div 
                        className={`p-2.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-xl ${iconColor} shadow-md transition-all duration-300 group-hover:shadow-xl flex-shrink-0`}
                        style={{ transform: 'translateZ(10px)' }}
                      >
                        <SubIcon className="w-5 h-5" />
                      </motion.div>
                    )}
                    <h3 className="case-study-card-title m-0 min-w-0 flex-1 text-left text-lg font-semibold leading-tight">
                      {subsection.title}
                    </h3>
                  </div>
                  
                  {/* Full content - always visible */}
                  <div className="text-muted-foreground">
                    <MarkdownRenderer content={subsection.content.trim()} variant="compact" />
                  </div>
                </div>
              </motion.div>
            );
          };

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + index * 0.08 }}
            >
              {/* Section Header */}
              <div className="mb-8 flex items-center justify-between">
                <h2 className="case-study-section-title">{section.title}</h2>
                {isEditMode && editingSection !== section.id && (
                  <div className="flex gap-2 flex-wrap">
                    {truncationControl}
                    {/* Move up/down arrows */}
                    {index > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionUp(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                    )}
                    {index < sectionsWithInserts.length - 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionDown(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingSection(section.title, section.content, section.id!)}
                      className="rounded-full"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Cards
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeCard(section.title, section.id!)}
                      className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      title="Delete this section"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Editable or Display Mode */}
              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4 bg-card/50 p-6 rounded-xl border border-border">
                  <Textarea
                    value={editedSectionContent}
                    onChange={(e) => setEditedSectionContent(e.target.value)}
                    className="min-h-[400px] font-mono text-sm"
                    placeholder="Enter role & impact content in Markdown format...&#10;&#10;Example:&#10;## Leadership&#10;- Led cross-functional team&#10;- Drove strategic decisions&#10;&#10;## Design&#10;- Created design system&#10;- Implemented user flows"
                  />
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelSectionEdit}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveSectionEdit(section.title)}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                /* 1 card: full width. 2 cards: equal columns. 3+: longest on top, rest in a pair. */
                <div className="space-y-6">
                  {subsections.length <= 2 ? (
                    <div className={`grid grid-cols-1 gap-6 ${subsections.length === 2 ? "lg:grid-cols-2" : ""}`}>
                      {subsections.map((card, idx) => renderRoleCard(card, `role-card-${idx}`))}
                    </div>
                  ) : (
                    <>
                      {largestCard && renderRoleCard(largestCard, 'largest-card')}
                      {otherCards.length > 0 && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                          {otherCards.map((card, idx) => renderRoleCard(card, `other-card-${idx}`))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </motion.div>
          );
        }

        // Special handling for Research Insights section (flexible title matching)
        const isResearchSection = isResearchInsightsSectionTitle(section.title);
        if (section.panelType !== "key-features" && isResearchSection) {
          console.log('🔍 Research section detected:', {
            title: section.title,
            contentLength: section.content?.length || 0,
            contentPreview: section.content?.substring(0, 300)
          });
          
          // Parse insights from ## subsections (same as competitive analysis)
          const parsedInsights = parseSubsections(section.content);
          console.log('🔍 Parsed insights:', {
            count: parsedInsights.length,
            insights: parsedInsights.map(i => ({
              name: i.name,
              contentLength: i.content?.length || 0,
              contentPreview: i.content?.substring(0, 100)
            }))
          });
          
          const insights = parsedInsights.map(item => ({
            title: item.name,
            description: item.content.trim()
          }));

          // Card layout needs ## headings. Prose without them used to vanish
          // (including the Edit button). Fall through to regular markdown.
          if (insights.length === 0) {
            console.warn('Research insights section has no parsed insights', {
              contentLength: section.content?.length || 0,
              contentPreview: section.content?.substring(0, 200)
            });
            if (!isEditMode && !(section.content || "").trim()) {
              return null;
            }
          } else {


          const insightGradients = [...PORTFOLIO_CARD_TILE_GRADIENTS];

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + index * 0.08 }}
            >
              {/* Section Header */}
              <div className="mb-8 flex items-center justify-between">
                <h2 className="case-study-section-title">{section.title}</h2>
                {isEditMode && editingSection !== section.id && (
                  <div className="flex gap-2 items-center flex-wrap">
                    {truncationControl}
                    {/* Grid Columns Control */}
                    {onResearchInsightsColumnsChange && (
                      <div className="flex items-center gap-2 mr-2">
                        <span className="text-xs text-muted-foreground">Grid:</span>
                        <div className="flex gap-1">
                          {[1, 2, 3].map((cols) => (
                            <Button
                              key={cols}
                              size="sm"
                              variant={researchInsightsColumns === cols ? "default" : "outline"}
                              onClick={() => onResearchInsightsColumnsChange(cols as 1 | 2 | 3)}
                              className="h-8 w-8 p-0"
                              title={`${cols}x${cols} grid`}
                            >
                              {cols}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* Move up/down arrows */}
                    {index > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionUp(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                    )}
                    {index < sectionsWithInserts.length - 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionDown(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingSection(section.title, section.content, section.id!)}
                      className="rounded-full"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Insights
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeCard(section.title, section.id!)}
                      className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      title="Delete this section"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Editable or Display Mode */}
              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4 bg-card/50 p-6 rounded-xl border border-border">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Section Title</label>
                    <Input
                      value={editedSectionTitle}
                      onChange={(e) => setEditedSectionTitle(e.target.value)}
                      placeholder="Enter section title"
                      className="font-semibold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Content (Markdown)</label>
                    <Textarea
                      value={editedSectionContent}
                      onChange={(e) => setEditedSectionContent(e.target.value)}
                      className="min-h-[400px] font-mono text-sm"
                      placeholder={'Enter research insights in Markdown format...\\n\\nExample:\\n## User needs\\nDescription of user needs\\n\\n## Pain points\\nDescription of pain points'}
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelSectionEdit}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveSectionEdit(section.title)}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                {(() => {
                  const leadIn = splitCardSectionLeadIn(section.content).leadIn;
                  const firstCard = insights[0];
                  const normalizeInsightText = (value: string) =>
                    value.replace(/^#+\s+/gm, "").replace(/\s+/g, " ").trim().toLowerCase();
                  const leadInIsFirstCard = Boolean(
                    leadIn &&
                    firstCard &&
                    normalizeInsightText(leadIn) ===
                      normalizeInsightText(`${firstCard.title}\n${firstCard.description}`),
                  );
                  return leadIn && !leadInIsFirstCard ? (
                  <div className="text-muted-foreground leading-relaxed">
                    <MarkdownRenderer
                      content={leadIn}
                      variant="compact"
                    />
                  </div>
                  ) : null;
                })()}
                <div className={`grid gap-6 ${
                  researchInsightsColumns === 1 ? 'grid-cols-1' :
                  researchInsightsColumns === 2 ? 'grid-cols-1 md:grid-cols-2' :
                  'grid-cols-1 md:grid-cols-2 lg:grid-cols-3'
                }`}>
                  {insights.map((insight, insightIndex) => {
                  const insightKey = 7000 + insightIndex; // Unique key for each insight
                  const isExpanded = expandedCards.has(insightKey);
                  
                  const fullContent = insight.description.trim();
                  const contentLines = fullContent.split('\n').filter(line => line.trim());
                  const activeColumns = (researchInsightsColumns ?? 3) as 1 | 2 | 3;
                  const charThresholdMap: Record<1 | 2 | 3, number> = { 1: 700, 2: 540, 3: 360 };
                  const collapsedHeightMap: Record<1 | 2 | 3, number> = { 1: 360, 2: 280, 3: 220 };
                  const charThreshold = charThresholdMap[activeColumns];
                  const collapsedHeight = collapsedHeightMap[activeColumns];
                  
                  const hasMore = truncateCards && (contentLines.length > 3 || fullContent.length > charThreshold);
                  const showGradient = hasMore && !isExpanded;
                  
                  console.log('🔍 Research insight card:', {
                    index: insightIndex,
                    title: insight.title,
                    contentLines: contentLines.length,
                    fullLength: fullContent.length,
                    hasMore,
                    isExpanded,
                    charThreshold,
                    collapsedHeight,
                    previewSample: fullContent.substring(0, 160)
                  });
                  
                  const gradient = insightGradients[insightIndex % insightGradients.length];
                  
                  return (
                    <motion.div
                      key={insightIndex}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 + insightIndex * 0.1 }}
                      whileHover={{ 
                        y: -8,
                        scale: 1.02,
                        transition: { 
                          type: "spring", 
                          stiffness: 300, 
                          damping: 20 
                        }
                      }}
                      className="relative p-6 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-xl border border-border/30 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden group"
                    >
                      {/* Top gradient accent */}
                      <div 
                        className="absolute top-0 left-0 right-0 h-1 rounded-t-xl"
                        style={{
                          background: gradient
                        }}
                      />

                      {/* Gradient glow on hover */}
                      <motion.div
                        className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                        style={{
                          background: `radial-gradient(circle at 50% 50%, ${portfolioAccentGlowFromGradient(gradient, 8)}, transparent 70%)`,
                        }}
                      />

                      {/* Content */}
                      <div className="relative z-10">
                        <h3 className="case-study-card-title text-lg mb-3">{insight.title}</h3>
                        {insight.description && (
                          <>
                            <div className="relative text-muted-foreground leading-relaxed text-sm">
                              <motion.div
                                initial={false}
                                animate={{
                                  height: hasMore && !isExpanded ? `${collapsedHeight}px` : "auto",
                                  opacity: 1,
                                  marginTop: 0
                                }}
                                transition={{ duration: 0.3, ease: "easeInOut" }}
                                className="overflow-hidden transition-all duration-300"
                                style={{ maxHeight: hasMore && !isExpanded ? `${collapsedHeight}px` : undefined }}
                              >
                                <MarkdownRenderer content={fullContent} variant="compact" />
                              </motion.div>
                              {showGradient && (
                                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-b from-transparent via-white/0 to-white/90 dark:via-slate-900/20 dark:to-slate-950/85" />
                              )}
                            </div>
                            
                            {hasMore && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCard(insightKey);
                                  e.currentTarget.blur();
                                }}
                                className="mt-3 flex items-center gap-1 text-sm font-medium transition-all relative cursor-pointer hover:translate-x-0.5"
                              >
                                <motion.span
                                  className="inline-block"
                                  animate={{
                                    backgroundImage: [
                                      [...PORTFOLIO_ANIMATED_BORDER_GRADIENTS]
                                    ],
                                  }}
                                  transition={{
                                    duration: 8,
                                    repeat: Infinity,
                                    ease: "linear",
                                  }}
                                  style={{
                                    backgroundImage: PORTFOLIO_ANIMATED_BORDER_GRADIENTS[0],
                                    backgroundClip: "text",
                                    WebkitBackgroundClip: "text",
                                    color: "transparent",
                                  }}
                                >
                                  {isExpanded ? "Show less" : "Show more"}
                                </motion.span>
                                <motion.span
                                  animate={{ rotate: isExpanded ? 180 : 0 }}
                                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                                  className="w-4 h-4 text-primary"
                                >
                                  {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </motion.span>
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
                </div>
              )}
            </motion.div>
          );
          }
        }

        // Special handling for Solution highlights section (titleless, 3 cards in a row)
        if (section.panelType !== "key-features" && section.title === "Solution highlights") {
          const highlights = parseSubsections(section.content);
          const highlightCards = highlights.map(item => ({
            title: item.name,
            description: item.content.trim()
          }));

          if (highlightCards.length === 0) {
            return null;
          }

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + index * 0.08 }}
            >
              {/* NO TITLE - Hidden title section for editing only */}
              {isEditMode && (
                <div className="mb-4 flex items-center justify-between opacity-50">
                  <h3 className="text-sm text-muted-foreground italic">{section.title} (title hidden in preview)</h3>
                  {editingSection !== section.id && (
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => startEditingSection(section.title, section.content, section.id!)}
                        className="rounded-full"
                      >
                        <Edit2 className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => removeCard(section.title, section.id!)}
                        className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                        title="Delete this section"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* Editable or Display Mode */}
              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4 bg-card/50 p-6 rounded-xl border border-border">
                  <Textarea
                    value={editedSectionContent}
                    onChange={(e) => setEditedSectionContent(e.target.value)}
                    className="min-h-[300px] font-mono text-sm"
                    placeholder={'Enter highlights...\\n\\nExample:\\n## Feature name\\nShort description'}
                  />
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelSectionEdit}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveSectionEdit(section.title)}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                /* 3 Cards in a Single Row */
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {highlightCards.map((highlight, idx) => {
                    const gradient = portfolioSectionGradientAt(5);
                    
                    return (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 + idx * 0.1 }}
                        whileHover={{ 
                          y: -8,
                          scale: 1.02,
                          transition: { duration: 0.2 }
                        }}
                        className="group relative p-8 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-2xl border border-border/30 shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden"
                        style={{
                          transform: 'translateZ(0)',
                          willChange: 'transform'
                        }}
                      >
                        {/* Gradient Glow Effect */}
                        <div 
                          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                          style={{
                            background: `radial-gradient(circle at 50% 0%, ${portfolioAccentGlowFromGradient(gradient)}, transparent 70%)`,
                          }}
                        />

                        {/* Content with z-depth */}
                        <div className="relative z-10 flex flex-col">
                          {/* Header */}
                          <div className="flex items-center gap-3 mb-4">
                            <motion.div 
                              className="p-2.5 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm rounded-xl text-emerald-600 dark:text-emerald-400 shadow-md transition-all duration-300 group-hover:shadow-xl flex-shrink-0"
                              style={{ transform: 'translateZ(10px)' }}
                            >
                              <CheckCircle className="w-5 h-5" />
                            </motion.div>
                            <h3 className="case-study-card-title text-lg">{highlight.title}</h3>
                          </div>
                          
                          {/* Content */}
                          <div className="text-muted-foreground text-sm">
                            <MarkdownRenderer content={highlight.description} variant="compact" />
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          );
        }

        // Key decisions: card grid with a controllable collapsed preview
        if (section.panelType !== "key-features" && isKeyDecisionsSectionTitle(section.title)) {
          const decisionCards = extractFeatureCards(section.content);
          if (decisionCards.length > 0 || (isEditMode && !(section.content || "").trim())) {
            const previewCount = Number.isFinite(decisionPreviewSentences)
              ? decisionPreviewSentences
              : 2;

            return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + index * 0.08 }}
            >
              <div className="mb-8 flex items-center justify-between gap-3 flex-wrap">
                <h2 className="case-study-section-title">{section.title}</h2>
                {isEditMode && editingSection !== section.id && (
                  <div className="flex gap-2 items-center flex-wrap">
                    {onDecisionColumnsChange && (
                      <div className="flex items-center gap-1">
                        {([1, 2, 3] as const).map((columns) => (
                          <Button
                            key={columns}
                            size="sm"
                            variant={decisionColumns === columns ? "default" : "outline"}
                            onClick={() => onDecisionColumnsChange(columns)}
                            aria-pressed={decisionColumns === columns}
                          >
                            {columns}-up
                          </Button>
                        ))}
                      </div>
                    )}
                    {onDecisionPreviewSentencesChange && (
                      <div className="flex items-center gap-1 mr-1">
                        <span className="text-xs text-muted-foreground whitespace-nowrap">Collapsed:</span>
                        {[
                          { value: 0, label: "All" },
                          { value: 1, label: "1 line" },
                          { value: 2, label: "2 lines" },
                          { value: 3, label: "3 lines" },
                        ].map((opt) => (
                          <Button
                            key={opt.value}
                            size="sm"
                            variant={previewCount === opt.value ? "default" : "outline"}
                            onClick={() => onDecisionPreviewSentencesChange(opt.value)}
                            className="h-8 px-2.5"
                            title={
                              opt.value === 0
                                ? "Show the full card"
                                : `Clamp the body to ${opt.value} line${opt.value === 1 ? "" : "s"}, then Show more`
                            }
                          >
                            {opt.label}
                          </Button>
                        ))}
                      </div>
                    )}
                    {index > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionUp(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                    )}
                    {index < sectionsWithInserts.length - 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionDown(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingSection(section.title, section.content, section.id!)}
                      className="rounded-full"
                    >
                      <Edit2 className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeCard(section.title, section.id!)}
                      className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      title="Delete this section"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4 bg-card/50 p-6 rounded-xl border border-border">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Section Title</label>
                    <Input
                      value={editedSectionTitle}
                      onChange={(e) => setEditedSectionTitle(e.target.value)}
                      placeholder="Key decisions"
                      className="font-semibold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Content (Markdown)</label>
                    <p className="text-xs text-muted-foreground">
                      Each ## heading is a card. Collapsed uses a 2-line clamp by default. Put <code className="text-[11px]">{'<!-- more -->'}</code> on its own line if you want a custom fold.
                    </p>
                    <Textarea
                      value={editedSectionContent}
                      onChange={(e) => setEditedSectionContent(e.target.value)}
                      className="min-h-[400px] font-mono text-sm"
                      placeholder={"## Hold it out of search until quality is good enough\n\nSearch was the destination. Early answers were not reliable enough to sit next to directory results.\n\n<!-- more -->\n\nOptional extra context behind Show more."}
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button size="sm" variant="outline" onClick={cancelSectionEdit}>
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button size="sm" onClick={() => saveSectionEdit(section.title)}>
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                <div className={`grid grid-cols-1 gap-6 ${decisionColumns === 3 ? "md:grid-cols-3" : decisionColumns === 2 ? "md:grid-cols-2" : ""}`}>
                  {decisionCards.map((decision, idx) => {
                    const decisionKey = 9000 + idx;
                    return (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 + idx * 0.1 }}
                      >
                        <KeyDecisionCard
                          title={decision.title}
                          body={decision.description}
                          clampLines={previewCount}
                          gradient={portfolioSectionGradientAt(6)}
                          isExpanded={expandedCards.has(decisionKey)}
                          onToggle={() => toggleCard(decisionKey)}
                        />
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
            );
          }
        }

        // Special handling for Key Features section (flexible title matching)
        const keyFeaturesBlock = isKeyFeaturesSection(section);
        const featureCards = keyFeaturesBlock ? extractFeatureCards(section.content) : [];
        // Card layout only when there are ## headings. Renaming Key features to
        // Results (prose, no ##) used to hit "0 cards" and return null.
        if (keyFeaturesBlock && (featureCards.length > 0 || (isEditMode && !(section.content || "").trim()))) {

          console.log('🧩 Key features detection:', {
            title: section.title,
            featureCount: featureCards.length,
            headings: featureCards.map(card => card.title),
            snippet: section.content?.slice(0, 200)
          });

          featureCards.forEach((card, idx) => {
            console.log('🧩 Feature card details:', {
              sectionTitle: section.title,
              index: idx,
              heading: card.title,
              descriptionPreview: card.description.slice(0, 120)
            });
          });

          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + index * 0.08 }}
            >
              {/* Section Header */}
              <div className="mb-8 flex items-center justify-between">
                <h2 className="case-study-section-title">{section.title}</h2>
                {isEditMode && editingSection !== section.id && (
                  <div className="flex gap-2 items-center">
                    {/* Move up/down arrows */}
                    {index > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionUp(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                    )}
                    {index < sectionsWithInserts.length - 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionDown(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    )}
                    {truncationControl}
                    {onKeyFeaturesColumnsChange && (
                      <div className="flex gap-1 mr-2">
                        {([1, 2, 3] as const).map(columns => (
                          <Button
                            key={columns}
                            size="sm"
                            variant={keyFeaturesColumns === columns ? "default" : "outline"}
                            onClick={() => onKeyFeaturesColumnsChange(columns)}
                            className="rounded-full"
                            aria-pressed={keyFeaturesColumns === columns}
                            title={columns === 1 ? "Single column" : `${columns} columns`}
                          >
                            {columns}-up
                          </Button>
                        ))}
                      </div>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingSection(section.title, section.content, section.id!)}
                      className="rounded-full"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Features
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeCard(section.title, section.id!)}
                      className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                      title="Delete this section"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Editable or Display Mode */}
              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4 bg-card/50 p-6 rounded-xl border border-border">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Section Title</label>
                    <Input
                      value={editedSectionTitle}
                      onChange={(e) => setEditedSectionTitle(e.target.value)}
                      placeholder="Enter section title"
                      className="font-semibold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Content (Markdown)</label>
                    <Textarea
                      value={editedSectionContent}
                      onChange={(e) => setEditedSectionContent(e.target.value)}
                      className="min-h-[400px] font-mono text-sm"
                      placeholder={'Enter key features in Markdown format...\\n\\nExample:\\n## Feature name\\nDescription of this key feature\\n\\n## Another feature\\nDescription'}
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelSectionEdit}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveSectionEdit(section.title)}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                /* Feature cards */
                <div className={`grid grid-cols-1 gap-6 ${keyFeaturesColumns === 3 ? 'md:grid-cols-3' : keyFeaturesColumns === 2 ? 'md:grid-cols-2' : ''}`}>
                  {featureCards.map((feature, idx) => {
                    const featureKey = 6000 + idx; // Unique key for each feature
                    const isExpanded = expandedCards.has(featureKey);
                    
                    // Preserve paragraph breaks while previewing two nonempty lines.
                    const contentLines = feature.description.trim().split('\n');
                    const nonemptyLineIndexes = contentLines.flatMap((line, index) => line.trim() ? [index] : []);
                    const previewEnd = (nonemptyLineIndexes[1] ?? nonemptyLineIndexes[0] ?? -1) + 1;
                    const previewContent = truncateCards ? contentLines.slice(0, previewEnd).join('\n') : feature.description.trim();
                    const remainingContent = contentLines.slice(previewEnd).join('\n').trim();
                    const hasMore = truncateCards && Boolean(remainingContent);
                    
                    const gradient = portfolioSectionGradientAt(5);
                    
                    return (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.6 + idx * 0.1 }}
                        whileHover={{ 
                          y: -8,
                          scale: 1.02,
                          transition: { duration: 0.2 }
                        }}
                        className="group relative p-8 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-2xl border border-border/30 shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden"
                        style={{
                          transform: 'translateZ(0)',
                          willChange: 'transform'
                        }}
                      >
                        {/* Gradient Glow Effect */}
                        <div 
                          className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                          style={{
                            background: `radial-gradient(circle at 50% 0%, ${portfolioAccentGlowFromGradient(gradient)}, transparent 70%)`,
                          }}
                        />

                        {/* Content with z-depth */}
                        <div className="relative z-10 flex flex-col">
                          {/* Header - No icon */}
                          <h3 className="case-study-card-title text-lg mb-4">{feature.title}</h3>
                          
                          {/* Content */}
                          {feature.description && (
                            <>
                              {/* Preview content - always visible */}
                              <div className="text-muted-foreground text-sm mb-2">
                                <MarkdownRenderer content={previewContent} variant="compact" />
                              </div>
                              
                              {/* Expanded content - conditionally visible */}
                              {hasMore && (
                                <motion.div
                                  initial={false}
                                  animate={{
                                    height: isExpanded ? "auto" : 0,
                                    opacity: isExpanded ? 1 : 0,
                                    marginTop: isExpanded ? 12 : 0
                                  }}
                                  transition={{ duration: 0.3, ease: "easeInOut" }}
                                  className="overflow-hidden"
                                >
                                  <div className="text-muted-foreground text-sm">
                                    <MarkdownRenderer content={remainingContent} variant="compact" />
                                  </div>
                                </motion.div>
                              )}
                              
                              {/* View more button */}
                              {hasMore && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleCard(featureKey);
                                    e.currentTarget.blur();
                                  }}
                                  className="mt-3 flex items-center gap-1 text-sm font-medium transition-all relative cursor-pointer hover:translate-x-0.5"
                                >
                                  <motion.span
                                    className="inline-block"
                                    animate={{
                                      backgroundImage: [
                                        [...PORTFOLIO_ANIMATED_BORDER_GRADIENTS]
                                      ],
                                    }}
                                    transition={{
                                      duration: 8,
                                      repeat: Infinity,
                                      ease: "linear",
                                    }}
                                    style={{
                                      backgroundClip: "text",
                                      WebkitBackgroundClip: "text",
                                      WebkitTextFillColor: "transparent",
                                    }}
                                  >
                                    {isExpanded ? "Show less" : "Show more"}
                                  </motion.span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                  )}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          );
        }

        // Special handling for Competitive Analysis section (flexible title matching)
        const isCompetitiveSection = section.title.toLowerCase().includes("competitive") || 
                                     section.title.toLowerCase().includes("competitor");
        const competitors = isCompetitiveSection ? parseCompetitiveAnalysis(section.content) : [];
        if (isCompetitiveSection && (competitors.length > 0 || (isEditMode && !(section.content || "").trim()))) {
          
          return (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 + index * 0.08 }}
            >
              {/* Section Header */}
              <div className="mb-8 flex items-center justify-between">
                <h2 className="case-study-section-title">{section.title}</h2>
                {isEditMode && editingSection !== section.id && (
                  <div className="flex gap-2 flex-wrap">
                    {truncationControl}
                    {/* Move up/down arrows */}
                    {index > 0 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionUp(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </Button>
                    )}
                    {index < sectionsWithInserts.length - 1 && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => moveSectionDown(section.title, section.id!)}
                        className="rounded-full p-2"
                        title="Move section down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEditingSection(section.title, section.content, section.id!)}
                      className="rounded-full"
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Edit Analysis
                    </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeCard(section.title, section.id!)}
                    className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    title="Delete this section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                  </div>
                )}
              </div>

              {/* Editable or Display Mode */}
              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4 bg-card/50 p-6 rounded-xl border border-border">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Section Title</label>
                    <Input
                      value={editedSectionTitle}
                      onChange={(e) => setEditedSectionTitle(e.target.value)}
                      placeholder="Enter section title"
                      className="font-semibold"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Content (Markdown)</label>
                    <Textarea
                      value={editedSectionContent}
                      onChange={(e) => setEditedSectionContent(e.target.value)}
                      className="min-h-[400px] font-mono text-sm"
                      placeholder={'Enter competitive analysis in Markdown format...\\n\\nExample:\\n## Competitor A\\nDescription\\n\\n## Competitor B\\nDescription'}
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelSectionEdit}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveSectionEdit(section.title)}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                /* Competitor Cards Grid - All visible with expandable content */
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {competitors.map((competitor, compIndex) => {
                  const competitorKey = 8000 + compIndex; // Unique key for each competitor
                  const isExpanded = expandedCards.has(competitorKey);
                  
                  // Get first line as preview (usually the competitor name/description)
                  const contentLines = competitor.content.trim().split('\n').filter(line => line.trim());
                  const previewLines = contentLines.slice(0, 2);
                  const previewContent = truncateCards ? previewLines.join('\n') : competitor.content.trim();
                  const hasMore = truncateCards && contentLines.length > 2;
                  
                  return (
                    <motion.div
                      key={compIndex}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 + compIndex * 0.1 }}
                      whileHover={{ 
                        y: -6,
                        transition: { 
                          type: "spring", 
                          stiffness: 300, 
                          damping: 20 
                        }
                      }}
                      className="relative p-6 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-xl border border-border/30 shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden group"
                    >
                      {/* Subtle gradient accent on left */}
                      <div 
                        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl"
                        style={{
                          background: config?.gradient || PORTFOLIO_ACCENT
                        }}
                      />

                      {/* Gradient glow on hover */}
                      <motion.div
                        className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
                        style={{
                          background: `radial-gradient(circle at 50% 50%, ${portfolioAccentGlowFromGradient(config.gradient, 8)}, transparent 70%)`,
                        }}
                      />

                      {/* Competitor content */}
                      <div className="relative z-10">
                        <h3 className="case-study-card-title mb-3 text-lg">{competitor.name}</h3>
                        
                        {/* Preview content - always visible */}
                        <div className="text-muted-foreground text-sm">
                          <MarkdownRenderer content={previewContent} variant="compact" />
                        </div>
                        
                        {/* Expanded content - conditionally visible */}
                        {hasMore && (
                          <motion.div
                            initial={false}
                            animate={{
                              height: isExpanded ? "auto" : 0,
                              opacity: isExpanded ? 1 : 0,
                              marginTop: isExpanded ? 12 : 0
                            }}
                            transition={{ duration: 0.3, ease: "easeInOut" }}
                            className="overflow-hidden"
                          >
                            <div className="text-muted-foreground text-sm">
                              <MarkdownRenderer content={contentLines.slice(2).join('\n')} variant="compact" />
                            </div>
                          </motion.div>
                        )}
                        
                        {/* View more button */}
                        {hasMore && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleCard(competitorKey);
                              e.currentTarget.blur(); // Remove focus after click
                            }}
                            className="mt-3 flex items-center gap-1 text-sm font-medium transition-all relative cursor-pointer hover:translate-x-0.5"
                          >
                            <motion.span
                              className="inline-block"
                              animate={{
                                backgroundImage: [
                                  [...PORTFOLIO_ANIMATED_BORDER_GRADIENTS]
                                ],
                              }}
                              transition={{
                                duration: 8,
                                repeat: Infinity,
                                ease: "linear",
                              }}
                              style={{
                                backgroundClip: "text",
                                WebkitBackgroundClip: "text",
                                WebkitTextFillColor: "transparent",
                              }}
                            >
                              {isExpanded ? "Show less" : "Show more"}
                            </motion.span>
                            {isExpanded ? (
                              <ChevronUp className={`w-4 h-4 ${config?.iconColor || 'text-blue-500'}`} />
                            ) : (
                              <ChevronDown className={`w-4 h-4 ${config?.iconColor || 'text-blue-500'}`} />
                            )}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
              )}
            </motion.div>
          );
        }

        // Regular section rendering - get config for decorative card styling
        // Note: config may already be declared above for special sections
        const regularSectionConfig = getSectionConfig(section.title);
        const isModernOverview = isModernDetail && section.title === "Overview";

        return (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 + index * 0.08 }}
            whileHover={
              isModernOverview
                ? undefined
                : {
                    y: -8,
                    transition: {
                      type: "spring",
                      stiffness: 300,
                      damping: 20,
                    },
                  }
            }
            className={
              isModernOverview
                ? "modern-case-study-overview"
                : "relative p-8 md:p-10 bg-gradient-to-br from-slate-50/10 via-white/15 to-gray-50/8 dark:from-slate-800/30 dark:via-slate-900/25 dark:to-slate-800/20 backdrop-blur-md rounded-2xl border border-border/30 shadow-lg hover:shadow-2xl transition-all duration-300 overflow-hidden group"
            }
          >
            {!isModernOverview ? (
              <>
            {/* Gradient top border */}
            <div 
              className="absolute top-0 left-0 right-0 h-1 rounded-t-2xl"
              style={{
                background: regularSectionConfig?.gradient || PORTFOLIO_ACCENT
              }}
            />

            {/* Animated decorative curved line */}
            <svg
              className="absolute right-0 top-0 h-full w-[25%] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"
              viewBox="0 0 100 200"
              xmlns="http://www.w3.org/2000/svg"
            >
              <motion.path
                d="M60,-20 Q70,30 75,80 Q80,130 85,180"
                fill="none"
                stroke={portfolioAccentFromGradient(regularSectionConfig?.gradient)}
                strokeWidth="18"
                strokeLinecap="round"
                className="group-hover:animate-[drawLine_2s_ease-in-out_forwards]"
                style={{
                  opacity: 0,
                  strokeDasharray: 1000,
                  strokeDashoffset: 1000,
                }}
              />
            </svg>

            {/* Bouncy dots */}
            {[
              { x: '85%', y: '20%', size: 6, delay: 0 },
              { x: '90%', y: '50%', size: 7, delay: 0.1 },
              { x: '88%', y: '80%', size: 5, delay: 0.2 },
            ].map((dot, dotIndex) => (
              <motion.div
                key={dotIndex}
                className="absolute rounded-full pointer-events-none opacity-0 scale-0 group-hover:animate-[bounceDot_1.5s_ease-out_forwards]"
                style={{
                  left: dot.x,
                  top: dot.y,
                  width: `${dot.size}px`,
                  height: `${dot.size}px`,
                  background: portfolioAccentFromGradient(regularSectionConfig?.gradient),
                  boxShadow: `0 0 ${dot.size * 2}px ${portfolioAccentAlpha(25)}`,
                  animationDelay: `${dot.delay}s`,
                }}
              />
            ))}

            {/* Gradient glow on hover */}
            <motion.div
              className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${portfolioAccentGlowFromGradient(regularSectionConfig?.gradient)}, transparent 70%)`,
              }}
            />

            {/* Subtle background pattern */}
            <div 
              className="absolute inset-0 opacity-[0.02] dark:opacity-[0.05] pointer-events-none rounded-2xl"
              style={{
                backgroundImage: `radial-gradient(circle at 2px 2px, currentColor 1px, transparent 1px)`,
                backgroundSize: '24px 24px'
              }}
            />
              </>
            ) : null}

            {/* Section header */}
            <div
              className="relative z-10 flex items-center justify-between mb-8"
            >
              <h2 className="case-study-section-title">{section.title}</h2>
              {isEditMode && editingSection !== section.id && (
                <div className="flex gap-2">
                  {/* Move up/down arrows */}
                  {index > 0 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => moveSectionUp(section.title, section.id!)}
                      className="rounded-full p-2"
                      title="Move section up"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                  )}
                  {index < sectionsWithInserts.length - 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => moveSectionDown(section.title, section.id!)}
                      className="rounded-full p-2"
                      title="Move section down"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => startEditingSection(section.title, section.content, section.id!)}
                    className="rounded-full"
                  >
                    <Edit2 className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeCard(section.title, section.id!)}
                    className="rounded-full text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                    title="Delete this section"
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>

            {/* Section header - Editable or Display */}
            {isEditMode && editingSection === section.id ? (
              <div className="mb-8 relative z-10">
                <label className="block text-sm font-medium mb-2">Section Title</label>
                <Input
                  value={editedSectionTitle}
                  onChange={(e) => setEditedSectionTitle(e.target.value)}
                  className="text-2xl font-bold"
                  placeholder="Section title..."
                />
              </div>
            ) : null}

            {/* Section content - Editable or Display */}
            <div className="relative z-10">
              {isEditMode && editingSection === section.id ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">Section Content (Markdown)</label>
                    <Textarea
                      value={editedSectionContent}
                      onChange={(e) => setEditedSectionContent(e.target.value)}
                      className="min-h-[300px] font-mono text-sm"
                      placeholder="Enter section content in Markdown format..."
                    />
                  </div>
                  <div className="flex gap-2 justify-end">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={cancelSectionEdit}
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => saveSectionEdit(section.title)}
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                  </div>
                </div>
              ) : section.panelType === "before-after" && /^##\s+/m.test(section.content) ? (() => {
                const parts = section.content.split(/^##\s+(.+)$/m);
                if (parts.length < 5) return <MarkdownRenderer content={section.content.trim()} />;
                const lead = parts[0].trim();
                const question = lead.match(/^Employee asks:\s*(.+)$/im)?.[1]?.replace(/^[“"']|[”"']$/g, '');
                return <>
                  {lead && !question && <MarkdownRenderer content={lead} />}
                  <CaseStudyBeforeAfter question={question}
                    before={{ label: parts[1].trim(), content: <MarkdownRenderer content={parts[2].trim()} /> }}
                    after={{ label: parts[3].trim(), content: <MarkdownRenderer content={parts[4].trim()} /> }} />
                </>;
              })() : (
                <MarkdownRenderer
                  content={
                    isProseCaseStudyTitle(section.title)
                      ? flattenProseSectionHeadings(section.content.trim())
                      : section.content.trim()
                  }
                />
              )}
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

export default CaseStudySections;
