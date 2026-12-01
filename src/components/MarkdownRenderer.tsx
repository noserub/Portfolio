interface MarkdownRendererProps {
  content: string;
  variant?: 'default' | 'compact' | 'writing';
}

export function MarkdownRenderer({ content, variant = 'default' }: MarkdownRendererProps) {
  // Add custom CSS for spacing and gradient bullets
  const customStyles = `
    /* Beautiful accessible link colors matching the color scheme */
    .markdown-content a,
    .markdown-content a.markdown-link {
      color: #ca8a04; /* yellow-600 for light mode */
      text-decoration: none;
      transition: all 0.2s ease;
      font-weight: 500;
    }
    
    .markdown-content a:hover,
    .markdown-content a.markdown-link:hover {
      color: #a16207; /* yellow-700 for hover */
      text-decoration: none;
    }
    
    .dark .markdown-content a,
    .dark .markdown-content a.markdown-link {
      color: #60a5fa; /* blue-400 for dark mode */
      text-decoration: none;
    }
    
    .dark .markdown-content a:hover,
    .dark .markdown-content a.markdown-link:hover {
      color: #93c5fd; /* blue-300 for hover in dark mode */
      text-decoration: none;
    }
    
    .markdown-content p + h1,
    .markdown-content ul + h1,
    .markdown-content p + h2,
    .markdown-content ul + h2 {
      margin-top: 2.5rem !important;
    }
    
    .markdown-content p + h3,
    .markdown-content ul + h3 {
      margin-top: 2rem !important;
    }
    
    .markdown-content p + h4,
    .markdown-content ul + h4 {
      margin-top: 1.75rem !important;
    }
    
    .markdown-content p + h5,
    .markdown-content ul + h5 {
      margin-top: 1.5rem !important;
    }
    
    .markdown-content p + h6,
    .markdown-content ul + h6 {
      margin-top: 1.25rem !important;
    }
    
    .markdown-content p {
      margin-bottom: 0.875rem !important;
    }
    
    .markdown-content p:last-child {
      margin-bottom: 0 !important;
    }
    
    .markdown-content br {
      display: inline !important;
      margin: 0 !important;
      line-height: inherit !important;
    }

    .markdown-content p.markdown-spacer {
      margin: 0 0 0.75rem !important;
      padding: 0 !important;
      height: 0;
      line-height: 0;
      overflow: hidden;
    }

    .markdown-content p.markdown-spacer br {
      display: none !important;
    }
    
    .markdown-content ul {
      margin-top: 1rem !important;
      margin-bottom: 1rem !important;
      list-style: none !important;
      padding-left: 0 !important;
    }
    
    .markdown-content ul:last-child {
      margin-bottom: 0 !important;
    }

    .markdown-content p + ul {
      margin-top: 0.5rem !important;
    }

    .markdown-content ul + p {
      margin-top: 0.25rem !important;
    }
    
    /* Tight spacing between headings and bullets */
    .markdown-content h2 + ul,
    .markdown-content h3 + ul,
    .markdown-content h4 + ul,
    .markdown-content h5 + ul,
    .markdown-content h6 + ul {
      margin-top: 0.5rem !important;
    }
    
    .markdown-content ul li {
      position: relative !important;
      padding-left: 1.5rem !important;
      margin-bottom: 0.5rem !important;
      display: block !important;
    }
    
    .markdown-content ul li:last-child {
      margin-bottom: 0 !important;
    }
    
    .markdown-content ul li::before {
      content: "" !important;
      flex-shrink: 0 !important;
      width: 0.375rem !important;
      height: 0.375rem !important;
      border-radius: 9999px !important;
      margin-top: 0.5rem !important;
      background: linear-gradient(135deg, #6a8f00, #84bd00, #95d004) !important;
      position: absolute !important;
      left: 0.25rem !important;
    }
    
    .markdown-content ul li::marker {
      content: none !important;
      display: none !important;
    }
    
    /* GitHub link styling with icon */
    .markdown-content a.github-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      vertical-align: middle;
    }
    
    .markdown-content a.github-link .github-icon {
      flex-shrink: 0;
      width: 18px !important;
      height: 18px !important;
      display: inline-block !important;
      vertical-align: middle !important;
      margin-right: 0.5rem !important;
    }
  `;

  const writingStyles = `
    .markdown-content--writing h1 {
      margin-bottom: 1.25rem !important;
    }

    .markdown-content--writing h2 {
      margin-bottom: 1.25rem !important;
    }

    .markdown-content--writing h3 {
      margin-bottom: 1rem !important;
    }

    .markdown-content--writing h4 {
      margin-bottom: 0.875rem !important;
    }
  `;

  const isStandaloneBr = (line: string): boolean => /^<br\s*\/?>$/i.test(line);

  // Parse markdown to HTML
  const parseMarkdown = (text: string): string => {
    let html = text || '';

    // Headers - Process in reverse order (6 to 1) to avoid conflicts
    html = html.replace(/^###### (.+)$/gm, '<h6>$1</h6>');
    html = html.replace(/^##### (.+)$/gm, '<h5>$1</h5>');
    html = html.replace(/^#### (.+)$/gm, '<h4>$1</h4>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');

    // Unordered lists - MUST come before italic parsing to avoid conflicts with asterisks
    const listItemStyle = variant === 'compact' 
      ? ' style="position: relative; padding-left: 1.5em; margin-bottom: 0.875rem; line-height: 1.7; font-size: 0.875rem; list-style: none;"'
      : '';
    html = html.replace(/^• (.+)$/gm, `<li${listItemStyle}>$1</li>`);
    html = html.replace(/^- (.+)$/gm, `<li${listItemStyle}>$1</li>`);
    html = html.replace(/^\* (.+)$/gm, `<li${listItemStyle}>$1</li>`);

    // Links - must come before bold/italic to avoid conflicts
    // Special handling for GitHub links - add icon
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => {
      const textLower = text.toLowerCase();
      const urlLower = url.toLowerCase();
      const isGitHubLink = 
        urlLower.includes('github.com') || 
        textLower.includes('github') || 
        (textLower.includes('view') && textLower.includes('code'));
      
      if (isGitHubLink) {
        return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="markdown-link github-link"><svg class="github-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: inline-block; vertical-align: middle; margin-right: 0.5rem;"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path></svg>${text}</a>`;
      }
      return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="markdown-link">${text}</a>`;
    });

    // Also handle HTML links that might already be in the content
    html = html.replace(/<a\s+([^>]*?)href=["']([^"']+)["']([^>]*?)>([^<]+)<\/a>/gi, (match, beforeHref, url, afterHref, text) => {
      const textLower = (text || '').toLowerCase().trim();
      const urlLower = (url || '').toLowerCase();
      const allAttrs = (beforeHref + ' ' + afterHref).trim();
      const isGitHubLink = 
        urlLower.includes('github.com') || 
        textLower.includes('github') || 
        (textLower.includes('view') && textLower.includes('code'));
      
      if (isGitHubLink && !allAttrs.includes('github-link')) {
        // Clean up duplicate commas and malformed attributes
        const cleanAttrs = (beforeHref + ' ' + afterHref)
          .replace(/,\s*,/g, ',')
          .replace(/,\s*>/g, '>')
          .replace(/\s+/g, ' ')
          .trim();
        
        // Build clean attributes
        let finalAttrs = `href="${url}"`;
        
        // Add target if not present or fix it
        if (cleanAttrs.includes('target=')) {
          finalAttrs += ' target="_blank"';
        } else {
          finalAttrs += ' target="_blank"';
        }
        
        // Add rel if not present
        if (!cleanAttrs.includes('rel=')) {
          finalAttrs += ' rel="noopener noreferrer"';
        }
        
        // Add or update class
        if (cleanAttrs.includes('class=')) {
          const classMatch = cleanAttrs.match(/class=["']([^"']+)["']/i);
          if (classMatch) {
            const classes = classMatch[1] + ' github-link markdown-link';
            finalAttrs += ` class="${classes}"`;
          } else {
            finalAttrs += ' class="github-link markdown-link"';
          }
        } else {
          finalAttrs += ' class="github-link markdown-link"';
        }
        
        return `<a ${finalAttrs}><svg class="github-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display: inline-block; vertical-align: middle; margin-right: 0.5rem;"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"></path><path d="M9 18c-4.51 2-5-2-7-2"></path></svg>${text.trim()}</a>`;
      }
      return match; // Return unchanged if not a GitHub link or already processed
    });

    // Bold
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    // Italic
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

    // Horizontal rules
    html = html.replace(/^---$/gm, '<hr />');

    // Wrap consecutive <li> in <ul>
    const ulStyle = variant === 'compact'
      ? ' style="list-style: none; padding: 0; margin: 0;"'
      : '';
    html = html.replace(/(<li.*?<\/li>\n?)+/gs, (match) => {
      return `<ul${ulStyle}>${match}</ul>`;
    });

    // Process line breaks - single line breaks become <br>, double become paragraph breaks
    const lines = html.split('\n');
    const processedLines: string[] = [];
    let currentParagraph: string[] = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = (lines[i] || '').trim();
      
      // Empty line separates paragraphs
      if (line === '') {
        if (currentParagraph.length > 0) {
          processedLines.push('<p>' + currentParagraph.join('<br>\n') + '</p>');
          currentParagraph = [];
        }
        continue;
      }

      // Standalone <br> adds a small controlled gap (e.g. after headings)
      if (isStandaloneBr(line)) {
        if (currentParagraph.length > 0) {
          processedLines.push('<p>' + currentParagraph.join('<br>\n') + '</p>');
          currentParagraph = [];
        }
        processedLines.push('<p class="markdown-spacer"><br></p>');
        continue;
      }
      
      // Don't wrap headers, lists, or hr in paragraphs
      if (
        line.startsWith('<h1') ||
        line.startsWith('<h2') ||
        line.startsWith('<h3') ||
        line.startsWith('<h4') ||
        line.startsWith('<h5') ||
        line.startsWith('<h6') ||
        line.startsWith('</h') ||
        line.startsWith('<ul') ||
        line.startsWith('</ul') ||
        line.startsWith('<li') ||
        line.startsWith('<hr')
      ) {
        // Flush current paragraph first
        if (currentParagraph.length > 0) {
          processedLines.push('<p>' + currentParagraph.join('<br>\n') + '</p>');
          currentParagraph = [];
        }
        processedLines.push(line);
      } else {
        // Trailing <br> is redundant; newline join already inserts one
        const normalizedLine = line.replace(/<br\s*\/?>\s*$/i, '');
        if (normalizedLine) currentParagraph.push(normalizedLine);
      }
    }
    
    // Flush remaining paragraph
    if (currentParagraph.length > 0) {
      processedLines.push('<p>' + currentParagraph.join('<br>\n') + '</p>');
    }

    html = processedLines.join('\n');

    return html;
  };

  const htmlContent = parseMarkdown(content);

  const compactStyles = variant === 'compact' ? `
    .markdown-content-compact p + p {
      margin-top: 1em;
    }

    .markdown-content-compact p.markdown-spacer {
      height: 0.75em;
      margin: 0;
      line-height: 0;
    }

    .markdown-content-compact p.markdown-spacer br {
      display: none;
    }

    /* Link colors for compact variant */
    .markdown-content-compact a,
    .markdown-content-compact a.markdown-link {
      color: #ca8a04; /* yellow-600 for light mode */
      text-decoration: none;
      transition: all 0.2s ease;
      font-weight: 500;
    }
    
    .markdown-content-compact a:hover,
    .markdown-content-compact a.markdown-link:hover {
      color: #a16207; /* yellow-700 for hover */
      text-decoration: none;
    }
    
    .dark .markdown-content-compact a,
    .dark .markdown-content-compact a.markdown-link {
      color: #60a5fa; /* blue-400 for dark mode */
      text-decoration: none;
    }
    
    .dark .markdown-content-compact a:hover,
    .dark .markdown-content-compact a.markdown-link:hover {
      color: #93c5fd; /* blue-300 for hover in dark mode */
      text-decoration: none;
    }
    
    .markdown-content-compact ul li::before {
      content: "•";
      position: absolute;
      left: 0.25em;
      top: 0;
      color: inherit;
    }
    .markdown-content-compact ul li:last-child {
      margin-bottom: 0 !important;
    }
    
    /* GitHub link styling with icon - compact variant */
    .markdown-content-compact a.github-link {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      vertical-align: middle;
    }
    
    .markdown-content-compact a.github-link .github-icon {
      flex-shrink: 0;
      width: 1rem;
      height: 1rem;
      display: inline-block;
      vertical-align: middle;
      margin-right: 0.25rem;
    }
  ` : '';

  if (variant === 'compact') {
    return (
      <>
        <style>{compactStyles}</style>
        <div 
          className="markdown-content-compact text-sm"
          dangerouslySetInnerHTML={{ __html: htmlContent }}
        />
      </>
    );
  }

  if (variant === 'writing') {
    return (
      <>
        <style>{customStyles}</style>
        <style>{writingStyles}</style>
        <div
          className="markdown-content markdown-content--writing prose prose-lg max-w-none
          prose-headings:font-['Montserrat',sans-serif]
          prose-h1:text-3xl prose-h1:font-semibold prose-h1:mt-10 prose-h1:mb-5 first:prose-h1:mt-0 prose-h1:scroll-mt-28
          prose-h2:text-2xl prose-h2:font-semibold prose-h2:mt-12 prose-h2:mb-5 prose-h2:scroll-mt-28
          prose-h3:text-xl prose-h3:font-semibold prose-h3:mt-8 prose-h3:mb-4
          prose-p:text-lg prose-p:leading-[1.75] prose-p:text-muted-foreground
          prose-ul:my-4 prose-ul:space-y-2
          prose-li:text-lg prose-li:leading-relaxed prose-li:text-muted-foreground
          prose-strong:text-foreground prose-strong:font-semibold
          prose-hr:my-10 prose-hr:border-border/50
          dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: htmlContent }}
        />
      </>
    );
  }

  return (
    <>
      <style>{customStyles}</style>
      <div 
        className="markdown-content prose prose-lg max-w-none
          prose-headings:font-['Montserrat',sans-serif]
          prose-h1:text-5xl prose-h1:font-bold prose-h1:mb-6 first:prose-h1:mt-0 prose-h1:leading-tight
          prose-h2:text-3xl prose-h2:font-bold prose-h2:mb-3 first:prose-h2:mt-0 prose-h2:leading-snug
          prose-h3:text-2xl prose-h3:font-semibold prose-h3:mb-2 first:prose-h3:mt-0 prose-h3:leading-snug
          prose-h4:text-xl prose-h4:font-semibold prose-h4:mb-2 first:prose-h4:mt-0
          prose-h5:text-lg prose-h5:font-semibold prose-h5:mb-2 first:prose-h5:mt-0
          prose-h6:text-base prose-h6:font-semibold prose-h6:mb-2 first:prose-h6:mt-0
          prose-p:text-lg prose-p:leading-relaxed prose-p:text-muted-foreground
          prose-ul:my-3 prose-ul:space-y-1 prose-ul:pl-0
          prose-li:text-lg prose-li:leading-relaxed prose-li:text-muted-foreground prose-li:marker:text-primary
          prose-strong:text-foreground prose-strong:font-semibold
          prose-hr:my-12 prose-hr:border-border/50
          dark:prose-invert"
        dangerouslySetInnerHTML={{ __html: htmlContent }}
      />
    </>
  );
}

export default MarkdownRenderer;