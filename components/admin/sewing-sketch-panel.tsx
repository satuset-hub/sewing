"use client";

import { useRef, useState, type PointerEvent } from "react";
import { Eraser, Pencil, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SewingSketchDrawing } from "./sewing-sketch-drawing";
import {
  maxSketchStrokes, maxStrokePoints, sketchHeight, sketchLabels, sketchWidth,
  type SewingSketch, type SketchPoint, type SketchStroke, type SketchTemplate,
} from "@/lib/sewing-sketch";

function position(event: PointerEvent<SVGSVGElement>): SketchPoint {
  const matrix = event.currentTarget.getScreenCTM();
  const point = new DOMPoint(event.clientX, event.clientY);
  const local = matrix ? point.matrixTransform(matrix.inverse()) : point;
  return [
    Math.round(Math.max(0, Math.min(sketchWidth, local.x))),
    Math.round(Math.max(0, Math.min(sketchHeight, local.y))),
  ];
}

function touchesStroke(stroke: SketchStroke, [x, y]: SketchPoint) {
  return stroke.some(([ax, ay], index) => {
    const [bx, by] = stroke[index + 1] ?? [ax, ay];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(x - ax - t * dx, y - ay - t * dy) <= 9;
  });
}

export function SewingSketchPanel({ initialSketch }: { initialSketch?: SewingSketch }) {
  const [sketch, setSketch] = useState<SewingSketch>(initialSketch ?? {});
  const [template, setTemplate] = useState<SketchTemplate>(() =>
    (Object.keys(initialSketch ?? {}) as SketchTemplate[]).find((key) => initialSketch?.[key]?.length) ?? "woman-front");
  const [tool, setTool] = useState<"pen" | "erase">("pen");
  const [active, setActive] = useState(false);
  const gesture = useRef<{ id: number; before: SketchStroke[]; strokes: SketchStroke[] } | null>(null);
  const [history, setHistory] = useState<Partial<Record<SketchTemplate, SketchStroke[][]>>>({});
  const strokes = sketch[template] ?? [];

  function update(next: SketchStroke[]) {
    setSketch((previous) => ({ ...previous, [template]: next }));
  }

  function draw(point: SketchPoint) {
    const current = gesture.current;
    if (!current) return;
    if (tool === "erase") {
      const next = current.strokes.filter((stroke) => !touchesStroke(stroke, point));
      if (next.length === current.strokes.length) return;
      current.strokes = next;
    } else {
      const last = current.strokes.at(-1);
      if (!last) return;
      const previous = last.at(-1);
      if (previous && Math.hypot(point[0] - previous[0], point[1] - previous[1]) < 2) return;
      const sampled = last.length < maxStrokePoints ? last : last.filter((_, index) => index % 2 === 0);
      current.strokes = [...current.strokes.slice(0, -1), [...sampled, point]];
    }
    update(current.strokes);
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    const current = gesture.current;
    if (!current || current.id !== event.pointerId) return;
    if (current.before !== current.strokes) {
      setHistory((previous) => ({ ...previous, [template]: [...(previous[template] ?? []).slice(-19), current.before] }));
    }
    gesture.current = null;
    setActive(false);
  }

  return <div className="flex min-w-0 flex-col rounded-2xl border bg-cream/40 p-3">
    <h3 className="mb-2 font-semibold">Sketsa Model <span className="text-xs font-normal text-muted">(opsional)</span></h3>
    <div className="flex items-center gap-1.5">
      <select aria-label="Manekin" value={template} disabled={active} onChange={(event) => setTemplate(event.target.value as SketchTemplate)}
        className="h-9 min-w-0 flex-1 rounded-xl border bg-white px-2 text-xs">
        {(Object.entries(sketchLabels) as [SketchTemplate, string][]).map(([key, label]) =>
          <option key={key} value={key}>{label}{sketch[key]?.length ? " •" : ""}</option>)}
      </select>
      <div className="flex shrink-0 gap-1" aria-label="Alat sketsa" role="group">
        <Button type="button" size="icon" variant={tool === "pen" ? "default" : "secondary"} disabled={active}
          aria-label="Pena" title="Pena" aria-pressed={tool === "pen"} onClick={() => setTool("pen")} className="size-9">
          <Pencil className="size-4" aria-hidden="true" />
        </Button>
        <Button type="button" size="icon" variant={tool === "erase" ? "default" : "secondary"} disabled={active}
          aria-label="Penghapus" title="Penghapus" aria-pressed={tool === "erase"} onClick={() => setTool("erase")} className="size-9">
          <Eraser className="size-4" aria-hidden="true" />
        </Button>
        <Button type="button" size="icon" variant="secondary" aria-label="Urungkan" title="Urungkan"
          disabled={active || (!strokes.length && !history[template]?.length)}
          onClick={() => {
            const previous = history[template] ?? [];
            update(previous.at(-1) ?? strokes.slice(0, -1));
            setHistory({ ...history, [template]: previous.slice(0, -1) });
          }} className="size-9">
          <Undo2 className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
    <div className="relative mt-2 aspect-[220/420] w-full max-w-80 self-center overflow-hidden rounded-xl border bg-white @min-[40rem]:aspect-auto @min-[40rem]:min-h-96 @min-[40rem]:max-w-none @min-[40rem]:flex-1">
      <SewingSketchDrawing template={template} strokes={strokes} aria-label={`Bidang gambar ${sketchLabels[template]}`}
        className="absolute inset-0 block size-full touch-none select-none"
        style={{ cursor: tool === "pen" ? "crosshair" : "cell" }}
        onPointerDown={(event) => {
          if (gesture.current || event.button !== 0 || (tool === "pen" && strokes.length >= maxSketchStrokes)) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          gesture.current = { id: event.pointerId, before: strokes, strokes };
          setActive(true);
          const point = position(event);
          if (tool === "erase") draw(point);
          else {
            const next = [...strokes, [point]];
            gesture.current.strokes = next;
            update(next);
          }
        }}
        onPointerMove={(event) => { if (gesture.current?.id === event.pointerId) draw(position(event)); }}
        onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish} />
    </div>
    {strokes.length >= maxSketchStrokes && <p role="status" className="mt-2 text-xs text-muted">Batas garis tercapai. Hapus atau urungkan garis untuk melanjutkan.</p>}
    <input type="hidden" name="sketch" value={JSON.stringify(sketch)} />
  </div>;
}
