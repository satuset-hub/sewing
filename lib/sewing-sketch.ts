import { z } from "zod";

export const sketchTemplates = ["woman-front", "woman-back", "man-front", "man-back"] as const;
export type SketchTemplate = (typeof sketchTemplates)[number];
export const sketchWidth = 220;
export const sketchHeight = 420;
export const maxSketchStrokes = 40;
export const maxStrokePoints = 180;

const point = z.tuple([
  z.number().int().min(0).max(sketchWidth),
  z.number().int().min(0).max(sketchHeight),
]);
export const sewingSketchSchema = z.partialRecord(
  z.enum(sketchTemplates),
  z.array(z.array(point).min(1).max(maxStrokePoints)).max(maxSketchStrokes),
);
export type SewingSketch = z.infer<typeof sewingSketchSchema>;
export type SketchPoint = z.infer<typeof point>;
export type SketchStroke = SketchPoint[];

export const sketchLabels: Record<SketchTemplate, string> = {
  "woman-front": "Wanita · Depan",
  "woman-back": "Wanita · Belakang",
  "man-front": "Pria · Depan",
  "man-back": "Pria · Belakang",
};
