import type { SVGProps } from "react";
import { sketchHeight, sketchWidth, type SketchStroke, type SketchTemplate } from "@/lib/sewing-sketch";

// Original symmetric fashion figures. Each outline uses the same drawing coordinates.
const womanOutline = "M99 54 Q98 66 86 69 L72 73 Q61 77 58 92 L49 145 L33 199 Q29 214 33 222 Q37 227 41 220 L48 204 L65 154 L76 112 Q76 133 85 153 Q91 171 81 190 Q69 214 77 245 Q81 267 84 286 Q80 310 85 332 L87 377 Q87 385 77 392 Q69 398 76 402 Q86 406 100 402 Q105 401 103 386 L102 373 L103 337 Q108 310 103 288 Q108 257 107 238 Q107 233 110 232";
const manOutline = "M98 55 L96 65 L69 73 Q55 77 53 92 L47 143 L32 196 Q27 209 31 220 Q35 226 40 221 L48 202 L62 152 L73 108 Q77 143 85 165 Q86 181 77 207 Q72 228 77 253 L82 287 Q78 309 83 331 L86 376 Q87 385 76 391 Q67 398 73 402 Q86 407 101 402 Q107 400 103 384 L102 372 L104 337 Q110 309 104 287 L107 239 Q107 232 110 230";

export function SewingSketchDrawing({ template, strokes, ...props }: SVGProps<SVGSVGElement> & {
  template: SketchTemplate; strokes: SketchStroke[];
}) {
  const woman = template.startsWith("woman");
  const back = template.endsWith("back");
  const outline = woman ? womanOutline : manOutline;
  return <svg viewBox={`0 0 ${sketchWidth} ${sketchHeight}`} {...props}>
    <g fill="none" stroke="#8b8992" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="M88 33 Q87 12 110 11 Q133 12 132 33 Q132 48 122 57 Q110 67 98 57 Q88 48 88 33Z" />
      <path d={outline} />
      <path d={outline} transform="translate(220 0) scale(-1 1)" />
      {back
        ? <path d="M97 65 Q110 74 123 65 M78 98 Q97 101 102 113 M142 98 Q123 101 118 113 M110 76 L110 158 M86 195 Q97 211 110 209 Q123 211 134 195" />
        : <path d={woman
          ? "M87 72 Q103 76 110 82 Q117 76 133 72 M78 112 Q86 124 101 119 M142 112 Q134 124 119 119 M109 165 L111 165 M83 192 Q93 206 105 213 M137 192 Q127 206 115 213"
          : "M85 72 Q103 75 110 82 Q117 75 135 72 M76 111 Q89 119 104 113 M144 111 Q131 119 116 113 M109 166 L111 166 M84 194 Q96 206 106 212 M136 194 Q124 206 114 212"} />}
    </g>
    <g fill="none" stroke="#332552" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      {strokes.map((stroke, index) => <polyline key={index}
        points={(stroke.length === 1 ? [stroke[0], [stroke[0][0] + 0.1, stroke[0][1]]] : stroke).map(([x, y]) => `${x},${y}`).join(" ")} />)}
    </g>
  </svg>;
}
