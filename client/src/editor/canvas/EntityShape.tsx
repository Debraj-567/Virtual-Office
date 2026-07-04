// Renders one OfficeEntity as pure Konva vector shapes (no raster images), with drag, hover
// highlight, and grid snapping. The Transformer in EditorCanvas handles resize/rotate.
import { useState } from 'react';
import { Arc, Circle, Group, Line, Rect, Text } from 'react-konva';
import type Konva from 'konva';

import { GRID_MINOR_PX, useEditorStore } from '../useEditorStore';
import { ENTITY_DEFAULTS, type OfficeEntity } from '../types';

interface EntityShapeProps {
  entity: OfficeEntity;
  isSelected: boolean;
}

// ─────────────────────────────────────────────────────────
// EntityBody()
// Purpose: the type-specific vector drawing for an entity, in local 0..width/0..height space so
// the Transformer's resize maps cleanly onto width/height.
// Reusability: internal to EntityShape; add a case here when introducing a new EntityType.
// ─────────────────────────────────────────────────────────
function EntityBody({ entity }: { entity: OfficeEntity }) {
  const d = ENTITY_DEFAULTS[entity.type];
  const fill = entity.fill ?? d.fill;
  const stroke = entity.stroke ?? d.stroke;
  const { width: w, height: h } = entity;

  switch (entity.type) {
    case 'room':
      return (
        <>
          <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} cornerRadius={16} />
          <Text
            text={entity.metadata.label ?? 'Room'}
            width={w}
            y={h - 24}
            align="center"
            fontSize={13}
            fontFamily="Inter, sans-serif"
            fill="#6b7280"
          />
        </>
      );
    case 'wall':
      return <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1} cornerRadius={2} />;
    case 'door':
      return (
        <>
          <Rect width={w} height={8} fill={fill} stroke={stroke} strokeWidth={1} cornerRadius={2} />
          <Arc x={0} y={8} innerRadius={0} outerRadius={h - 8} angle={90} stroke={stroke} dash={[4, 4]} />
        </>
      );
    case 'window':
      return <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1} cornerRadius={2} />;
    case 'desk':
      return <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} cornerRadius={6} />;
    case 'chair':
      return <Circle x={w / 2} y={h / 2} radius={Math.min(w, h) / 2} fill={fill} stroke={stroke} strokeWidth={1} />;
    case 'meetingTable':
      return <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} cornerRadius={10} />;
    case 'plant':
      return (
        <>
          <Rect x={w * 0.3} y={h * 0.6} width={w * 0.4} height={h * 0.4} fill="#b08968" cornerRadius={3} />
          <Circle x={w / 2} y={h * 0.35} radius={w * 0.42} fill={fill} />
          <Circle x={w * 0.22} y={h * 0.5} radius={w * 0.28} fill={fill} />
          <Circle x={w * 0.78} y={h * 0.5} radius={w * 0.28} fill={fill} />
        </>
      );
    case 'sofa':
      return (
        <>
          <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} cornerRadius={10} />
          <Rect width={w} height={h * 0.32} fill="#d6cbb8" cornerRadius={10} />
        </>
      );
    case 'cabinet':
      return (
        <>
          <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} cornerRadius={4} />
          <Line points={[w / 2, 2, w / 2, h - 2]} stroke={stroke} strokeWidth={1} />
        </>
      );
    case 'whiteboard':
      return (
        <>
          <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={2} cornerRadius={3} />
          <Line points={[8, h / 2, w * 0.4, h / 2 - 3, w * 0.7, h / 2 + 2]} stroke="#94a3b8" strokeWidth={1.5} />
        </>
      );
    case 'monitor':
      return (
        <>
          <Rect width={w} height={h * 0.75} fill={fill} stroke={stroke} strokeWidth={1} cornerRadius={3} />
          <Rect x={w * 0.4} y={h * 0.75} width={w * 0.2} height={h * 0.25} fill="#64748b" />
        </>
      );
    case 'printer':
      return (
        <>
          <Rect width={w} height={h} fill={fill} stroke={stroke} strokeWidth={1.5} cornerRadius={5} />
          <Line points={[8, h * 0.35, w - 8, h * 0.35]} stroke="#94a3b8" strokeWidth={2} />
        </>
      );
    case 'avatar':
      return (
        <>
          <Circle x={w / 2} y={h / 2} radius={w / 2} fill={fill} stroke={stroke} strokeWidth={2} />
          <Circle x={w * 0.82} y={h * 0.82} radius={5} fill="#22c55e" stroke="#ffffff" strokeWidth={1.5} />
        </>
      );
  }
}

// ─────────────────────────────────────────────────────────
// EntityShape()
// Purpose: wraps an entity's vector body in a Konva Group carrying position/rotation/opacity,
// selection/hover feedback (shadow lift), drag with optional grid snap, and click-to-select
// (shift toggles membership in a multi-selection).
// Reusability: generic renderer for every entity type — EditorCanvas maps the document to these.
// ─────────────────────────────────────────────────────────
export function EntityShape({ entity, isSelected }: EntityShapeProps) {
  const [hovered, setHovered] = useState(false);
  const snapEnabled = useEditorStore((s) => s.snapEnabled);

  const handleSelect = (e: Konva.KonvaEventObject<MouseEvent>) => {
    e.cancelBubble = true;
    if (entity.locked) return;
    const { selectedIds, setSelected } = useEditorStore.getState();
    if (e.evt.shiftKey) {
      setSelected(
        selectedIds.includes(entity.id)
          ? selectedIds.filter((id) => id !== entity.id)
          : [...selectedIds, entity.id]
      );
    } else if (!selectedIds.includes(entity.id)) {
      setSelected([entity.id]);
    }
  };

  return (
    <Group
      id={entity.id}
      name="entity"
      x={entity.x}
      y={entity.y}
      rotation={entity.rotation}
      opacity={entity.opacity}
      visible={!entity.hidden}
      draggable={!entity.locked}
      onMouseDown={handleSelect}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onDragMove={(e) => {
        if (!snapEnabled) return;
        const node = e.target;
        node.position({
          x: Math.round(node.x() / GRID_MINOR_PX) * GRID_MINOR_PX,
          y: Math.round(node.y() / GRID_MINOR_PX) * GRID_MINOR_PX,
        });
      }}
      onDragEnd={(e) => {
        useEditorStore.getState().updateEntity(entity.id, { x: e.target.x(), y: e.target.y() });
      }}
      shadowColor="#111827"
      shadowOpacity={hovered || isSelected ? 0.25 : 0}
      shadowBlur={hovered || isSelected ? 12 : 0}
      shadowOffsetY={hovered || isSelected ? 3 : 0}
    >
      <EntityBody entity={entity} />
    </Group>
  );
}
