import * as PIXI from 'pixi.js';

type RoomKind = 'team' | 'privateOffice' | 'openWorkspace' | 'kitchen' | 'lounge';

export interface OfficeZone {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: RoomKind;
  accentColor?: number;
}

export interface MeetingRoomLayout {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

// Coordinate definitions for the rooms matching the cropped 3D floor plan layout (571x392)
export const OFFICE_ZONES: OfficeZone[] = [
  { name: 'London', x: 20, y: 15, width: 80, height: 75, kind: 'team' },
  { name: 'Munich', x: 20, y: 100, width: 80, height: 80, kind: 'team' },
  { name: 'Paris', x: 20, y: 285, width: 80, height: 50, kind: 'team' },
  { name: 'Hangout (Left)', x: 110, y: 15, width: 70, height: 75, kind: 'lounge' },
  { name: 'Auditorium', x: 190, y: 125, width: 190, height: 115, kind: 'openWorkspace' },
  { name: 'Engineering', x: 190, y: 250, width: 190, height: 85, kind: 'team' },
  { name: 'Kitchen', x: 465, y: 15, width: 85, height: 75, kind: 'kitchen' },
  { name: 'Hangout (Right)', x: 385, y: 15, width: 70, height: 75, kind: 'lounge' },
  { name: 'Madrid', x: 470, y: 100, width: 80, height: 80, kind: 'team' },
  { name: 'D & I Group', x: 470, y: 190, width: 80, height: 95, kind: 'team' },
  { name: 'New York', x: 470, y: 295, width: 80, height: 90, kind: 'team' },
  
  // Private Offices at the bottom
  { name: "Miguel's Office", x: 110, y: 345, width: 45, height: 42, kind: 'privateOffice' },
  { name: "Zach's Office", x: 155, y: 345, width: 45, height: 42, kind: 'privateOffice' },
  { name: "Pete's Office", x: 200, y: 345, width: 45, height: 42, kind: 'privateOffice' },
  { name: 'My Office', x: 245, y: 345, width: 45, height: 42, kind: 'privateOffice' },
  { name: "Beta's Office", x: 290, y: 345, width: 45, height: 42, kind: 'privateOffice' },
  { name: "Jeanette's Office", x: 335, y: 345, width: 45, height: 42, kind: 'privateOffice' },
];

export const MEETING_ROOMS: MeetingRoomLayout[] = [];

// Since we are loading the beautiful 3D background image directly as a sprite in MapCanvas.tsx,
// we do not need to procedurally draw vector room boxes, tables, chairs, or plants anymore.
// We return an empty container to keep imports valid and simplify the canvas composition.
export function drawOfficeZones(): PIXI.Container {
  return new PIXI.Container();
}
