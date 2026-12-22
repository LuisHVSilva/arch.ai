import ELK from 'elkjs/lib/elk.bundled.js';
import type { DiagramEdgeDto, DiagramNodeDto } from '../types/models';

/**
 * Computes layered horizontal or vertical graph layouts using ELK.js.
 */
export class LayoutService {
  private static readonly elk = new ELK();

  /**
   * Computes non-overlapping node positions for the supplied diagram nodes and edges.
   */
  public static async autoLayout(
    nodes: readonly DiagramNodeDto[],
    edges: readonly DiagramEdgeDto[],
    direction: 'RIGHT' | 'DOWN' = 'RIGHT',
  ): Promise<DiagramNodeDto[]> {
    if (nodes.length === 0) {
      return [];
    }
    const graph = await this.elk.layout({
      id: 'root',
      layoutOptions: {
        'elk.algorithm': 'layered',
        'elk.direction': direction,
        'elk.spacing.nodeNode': '48',
        'elk.layered.spacing.nodeNodeBetweenLayers': '72',
      },
      children: nodes.map((n) => ({
        id: n.id,
        width: Math.max(160, n.width),
        height: Math.max(80, n.height),
      })),
      edges: edges.map((e) => ({
        id: e.id,
        sources: [e.sourceNodeId],
        targets: [e.targetNodeId],
      })),
    });

    const positioned = new Map(
      (graph.children ?? []).map((child) => [child.id, { x: child.x ?? 0, y: child.y ?? 0 }]),
    );
    return nodes.map((n) => {
      const pos = positioned.get(n.id);
      return pos ? { ...n, x: Math.round(pos.x), y: Math.round(pos.y) } : n;
    });
  }
}
