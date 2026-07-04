// The editor's infinite canvas: renders the entity document via react-konva with a two-level
// grid, wheel zoom toward the pointer, space/middle-drag pan, marquee multi-select, and a
// Transformer for resize/rotate on the current selection.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Layer, Line, Rect, Stage, Transformer } from 'react-konva';
import Konva from 'konva';

import { GRID_MINOR_PX, useEditorStore, ZOOM_MAX, ZOOM_MIN } from '../useEditorStore';
import type { EntityType } from '../types';

import { EntityShape } from './EntityShape';

const GRID_MAJOR_PX = GRID_MINOR_PX * 5;
const GRID_MINOR_COLOR = '#eef1f6';
const GRID_MAJOR_COLOR = '#e2e7f0';
const MARQUEE_FILL = 'rgba(37, 99, 235, 0.08)';
const MARQUEE_STROKE = '#2563EB';
const WHEEL_ZOOM_FACTOR = 1.06;

interface MarqueeRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface EditorCanvasProps {
  onMouseWorldMove: (pos: { x: number; y: number }) => void;
}

// ─────────────────────────────────────────────────────────
// buildGridLines()
// Purpose: computes the grid line coordinates covering the currently visible world rect, at a
// given spacing — recomputed per render so the grid feels infinite as you pan/zoom.
// Reusability: internal helper for this canvas only.
// ─────────────────────────────────────────────────────────
function buildGridLines(
  spacing: number,
  view: { x0: number; y0: number; x1: number; y1: number }
): Array<[number, number, number, number]> {
  const lines: Array<[number, number, number, number]> = [];
  for (let x = Math.floor(view.x0 / spacing) * spacing; x <= view.x1; x += spacing) {
    lines.push([x, view.y0, x, view.y1]);
  }
  for (let y = Math.floor(view.y0 / spacing) * spacing; y <= view.y1; y += spacing) {
    lines.push([view.x0, y, view.x1, y]);
  }
  return lines;
}

// ─────────────────────────────────────────────────────────
// EditorCanvas()
// Purpose: hosts the Konva Stage — grid layer, entity layer (rendered from store state, order =
// z-order), selection Transformer, and marquee rectangle. Owns viewport interactions: wheel
// zooms toward the pointer, holding Space (or middle mouse) pans, clicking empty space starts a
// marquee selection, and HTML5 drops from the palette add entities at the drop point.
// Reusability: single canvas component, mounted once by EditorPage.
// ─────────────────────────────────────────────────────────
export function EditorCanvas({ onMouseWorldMove }: EditorCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [size, setSize] = useState({ width: 800, height: 600 });
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [marquee, setMarquee] = useState<MarqueeRect | null>(null);

  const entities = useEditorStore((s) => s.entities);
  const selectedIds = useEditorStore((s) => s.selectedIds);
  const zoom = useEditorStore((s) => s.zoom);
  const pan = useEditorStore((s) => s.pan);
  const gridVisible = useEditorStore((s) => s.gridVisible);

  // Track container size so the Stage always fills the center pane.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Space-to-pan, tracked at the window level (ignored while typing in panel inputs).
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      setSpaceHeld(true);
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpaceHeld(false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  // Attach the Transformer to the currently-selected (unlocked) nodes.
  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    if (!transformer || !stage) return;
    const lockedIds = new Set(entities.filter((ent) => ent.locked).map((ent) => ent.id));
    const nodes = selectedIds
      .filter((id) => !lockedIds.has(id))
      .map((id) => stage.findOne(`#${id}`))
      .filter((n): n is Konva.Node => Boolean(n));
    transformer.nodes(nodes);
  }, [selectedIds, entities]);

  const view = useMemo(
    () => ({
      x0: -pan.x / zoom,
      y0: -pan.y / zoom,
      x1: (-pan.x + size.width) / zoom,
      y1: (-pan.y + size.height) / zoom,
    }),
    [pan, zoom, size]
  );

  // Skip minor lines when zoomed far out — they'd blur into noise and cost hundreds of nodes.
  const minorLines = gridVisible && zoom > 0.4 ? buildGridLines(GRID_MINOR_PX, view) : [];
  const majorLines = gridVisible ? buildGridLines(GRID_MAJOR_PX, view) : [];

  function toWorld(stagePos: { x: number; y: number }): { x: number; y: number } {
    return { x: (stagePos.x - pan.x) / zoom, y: (stagePos.y - pan.y) / zoom };
  }

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    const oldZoom = zoom;
    const nextZoom = Math.min(
      ZOOM_MAX,
      Math.max(ZOOM_MIN, e.evt.deltaY < 0 ? oldZoom * WHEEL_ZOOM_FACTOR : oldZoom / WHEEL_ZOOM_FACTOR)
    );
    // Keep the world point under the cursor fixed while zooming.
    const worldAtPointer = toWorld(pointer);
    useEditorStore.getState().setZoom(nextZoom);
    useEditorStore.getState().setPan({
      x: pointer.x - worldAtPointer.x * nextZoom,
      y: pointer.y - worldAtPointer.y * nextZoom,
    });
  };

  const handleMouseDown = (e: Konva.KonvaEventObject<MouseEvent>) => {
    if (spaceHeld || e.evt.button === 1) return; // stage drag handles panning
    if (e.target !== stageRef.current) return; // clicked an entity, not empty space
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer) return;
    const world = toWorld(pointer);
    setMarquee({ x1: world.x, y1: world.y, x2: world.x, y2: world.y });
    useEditorStore.getState().setSelected([]);
  };

  const handleMouseMove = () => {
    const pointer = stageRef.current?.getPointerPosition();
    if (!pointer) return;
    const world = toWorld(pointer);
    onMouseWorldMove(world);
    if (marquee) setMarquee({ ...marquee, x2: world.x, y2: world.y });
  };

  const handleMouseUp = () => {
    if (!marquee) return;
    const [mx0, mx1] = [Math.min(marquee.x1, marquee.x2), Math.max(marquee.x1, marquee.x2)];
    const [my0, my1] = [Math.min(marquee.y1, marquee.y2), Math.max(marquee.y1, marquee.y2)];
    // Axis-aligned bbox check (rotation ignored) — fine for selection purposes at this scale.
    const hits = entities
      .filter(
        (ent) =>
          !ent.locked &&
          !ent.hidden &&
          ent.x < mx1 &&
          ent.x + ent.width > mx0 &&
          ent.y < my1 &&
          ent.y + ent.height > my0
      )
      .map((ent) => ent.id);
    if (hits.length > 0) useEditorStore.getState().setSelected(hits);
    setMarquee(null);
  };

  // Bake Transformer scale back into width/height so entities stay scale-free in the document.
  const handleTransformEnd = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const { entities: current, commit } = useEditorStore.getState();
    const next = current.map((ent) => {
      if (!selectedIds.includes(ent.id)) return ent;
      const node = stage.findOne(`#${ent.id}`);
      if (!node) return ent;
      const patch = {
        x: node.x(),
        y: node.y(),
        rotation: node.rotation(),
        width: Math.max(8, ent.width * node.scaleX()),
        height: Math.max(8, ent.height * node.scaleY()),
      };
      node.scale({ x: 1, y: 1 });
      return { ...ent, ...patch };
    });
    commit(next);
  };

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-surface"
      style={{ cursor: spaceHeld ? 'grab' : 'default' }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const type = e.dataTransfer.getData('entity-type') as EntityType;
        if (!type) return;
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const world = toWorld({ x: e.clientX - rect.left, y: e.clientY - rect.top });
        useEditorStore.getState().addEntityAt(type, world.x, world.y);
      }}
    >
      <Stage
        ref={stageRef}
        width={size.width}
        height={size.height}
        scaleX={zoom}
        scaleY={zoom}
        x={pan.x}
        y={pan.y}
        draggable={spaceHeld}
        onDragEnd={(e) => {
          if (e.target === stageRef.current) {
            useEditorStore.getState().setPan({ x: e.target.x(), y: e.target.y() });
          }
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <Layer listening={false}>
          {minorLines.map((pts, i) => (
            <Line key={`mi${i}`} points={pts} stroke={GRID_MINOR_COLOR} strokeWidth={1 / zoom} />
          ))}
          {majorLines.map((pts, i) => (
            <Line key={`ma${i}`} points={pts} stroke={GRID_MAJOR_COLOR} strokeWidth={1 / zoom} />
          ))}
        </Layer>

        <Layer>
          {entities.map((ent) => (
            <EntityShape key={ent.id} entity={ent} isSelected={selectedIds.includes(ent.id)} />
          ))}
          <Transformer
            ref={transformerRef}
            rotateEnabled
            keepRatio={false}
            anchorSize={8}
            anchorCornerRadius={2}
            anchorStroke="#2563EB"
            borderStroke="#2563EB"
            onTransformEnd={handleTransformEnd}
          />
          {marquee && (
            <Rect
              x={Math.min(marquee.x1, marquee.x2)}
              y={Math.min(marquee.y1, marquee.y2)}
              width={Math.abs(marquee.x2 - marquee.x1)}
              height={Math.abs(marquee.y2 - marquee.y1)}
              fill={MARQUEE_FILL}
              stroke={MARQUEE_STROKE}
              strokeWidth={1 / zoom}
              listening={false}
            />
          )}
        </Layer>
      </Stage>
    </div>
  );
}
