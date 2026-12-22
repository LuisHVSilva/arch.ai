import { toPng, toSvg } from 'html-to-image';
import { remark } from 'remark';
import remarkHtml from 'remark-html';

/**
 * Browser download, visual canvas export (PNG/SVG), and safe Markdown preview helpers.
 */
export class VisualExportService {
  /**
   * Triggers a file download in the browser.
   */
  public static download(fileName: string, content: BlobPart, mimeType = 'text/plain;charset=utf-8'): void {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /**
   * Exports the React Flow viewport element to PNG or SVG with safe background color.
   */
  public static async exportCanvas(
    format: 'png' | 'svg',
    diagramName: string,
    backgroundColor: string,
  ): Promise<void> {
    const el = document.querySelector<HTMLElement>('.react-flow__viewport');
    if (!el) {
      throw new Error('Canvas viewport not mounted');
    }
    const dataUrl =
      format === 'png'
        ? await toPng(el, { backgroundColor, pixelRatio: 2, cacheBust: true })
        : await toSvg(el, { backgroundColor, cacheBust: true });
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${diagramName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'diagram'}.${format}`;
    link.click();
  }

  /**
   * Renders Markdown safely to HTML (raw HTML stripped by remark-html default sanitize).
   */
  public static async renderMarkdownSafe(markdown: string): Promise<string> {
    const result = await remark().use(remarkHtml, { sanitize: true }).process(markdown);
    return String(result);
  }
}
