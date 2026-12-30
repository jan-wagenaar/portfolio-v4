import type { FloorId } from "./floor-stills";

export interface FloorEntry {
  id: FloorId;
  number: number;
  title: string;
  color: string;
}

export const floors: FloorEntry[] = [
  { id: "desk", number: 5, title: "Desk", color: "#2c6458" },
  { id: "work", number: 4, title: "Selected work", color: "#2d5080" },
  { id: "how", number: 3, title: "How I work", color: "#8c581b" },
  { id: "experience", number: 2, title: "Experience", color: "#8b3528" },
  { id: "off", number: 1, title: "Off the clock", color: "#5a3154" },
  { id: "coffee", number: 0, title: "Coffee", color: "#22355a" },
];
