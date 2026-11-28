import { readGpuEmphasis } from "./gpu-effects";
import type { GpuMark } from "./scene";

const namespace = "http://www.w3.org/2000/svg";
const property = "--chart-gpu-paint-filter";

/** Reveal the semantic geometry when no GPU frame can be presented. */
export function createSvgFallback() {
  const restored = new Map<
    SVGGraphicsElement,
    { mark: GpuMark; restore: () => void; update: () => void }
  >();
  return {
    draw(marks: ReadonlyMap<SVGGraphicsElement, GpuMark>) {
      for (const [node, state] of restored) {
        if (marks.get(node) !== state.mark) {
          state.restore();
          restored.delete(node);
        }
      }
      for (const [node, mark] of marks) {
        if (restored.has(node)) {
          restored.get(node)!.update();
          continue;
        }
        const value = node.style.getPropertyValue(property);
        const priority = node.style.getPropertyPriority(property);
        node.style.setProperty(property, "var(--chart-gpu-color-filter, none)");
        const children: SVGElement[] = [];
        let oldFill = node.style.fill;
        const oldFillPriority = node.style.getPropertyPriority("fill");
        let oldOpacity = node.style.opacity;
        const oldOpacityPriority = node.style.getPropertyPriority("opacity");
        let update = () => {};
        if (mark.kind === "path" && mark.gradient) {
          const defs = document.createElementNS(namespace, "defs");
          defs.setAttribute("data-chart-svg-fallback", "");
          const gradient = document.createElementNS(
            namespace,
            "linearGradient",
          );
          gradient.id = `chart-svg-gradient-${crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
          gradient.setAttribute("x1", "0");
          gradient.setAttribute("x2", "0");
          gradient.setAttribute("y1", "0");
          gradient.setAttribute("y2", "1");
          const color =
            node.style.fill ||
            node.getAttribute("fill") ||
            getComputedStyle(node).fill;
          for (const [offset, opacity] of [
            ["5%", mark.gradient.startOpacity],
            ["95%", mark.gradient.endOpacity],
          ] as const) {
            const stop = document.createElementNS(namespace, "stop");
            stop.setAttribute("offset", offset);
            stop.style.stopColor = color;
            stop.setAttribute("stop-opacity", String(opacity));
            gradient.append(stop);
          }
          defs.append(gradient);
          node.parentNode?.insertBefore(defs, node);
          children.push(defs);
          const reference = `url("#${gradient.id}")`;
          node.style.fill = reference;
          update = () => {
            // React can update a series color without replacing its geometry.
            if (node.style.fill !== reference) {
              oldFill = node.style.fill;
              const nextColor =
                oldFill ||
                node.getAttribute("fill") ||
                getComputedStyle(node).fill;
              for (const stop of gradient.children) {
                (stop as SVGStopElement).style.stopColor = nextColor;
              }
              node.style.fill = reference;
            }
          };
        }
        // Dense scatter has a selector proxy instead of individual SVG marks.
        // Materialize its geometry only on devices without a working GPU.
        if (mark.kind === "cloud") {
          let baseline = Number(getComputedStyle(node).opacity);
          const group = document.createElementNS(namespace, "g");
          const points = new Map<number, SVGCircleElement>();
          node.style.opacity = "1";
          group.setAttribute("data-chart-svg-fallback", "");
          group.setAttribute("aria-hidden", "true");
          group.style.pointerEvents = "none";
          for (let i = 0; i < mark.radii.length; i++) {
            const x = mark.positions[i * 2],
              y = mark.positions[i * 2 + 1],
              r = mark.radii[i];
            if (![x, y, r].every(Number.isFinite) || r < 0) {
              continue;
            }
            const circle = document.createElementNS(namespace, "circle");
            circle.setAttribute("cx", String(x));
            circle.setAttribute("cy", String(y));
            circle.setAttribute("r", String(r));
            group.append(circle);
            points.set(i, circle);
          }
          node.append(group);
          children.push(group);
          update = () => {
            if (node.style.opacity !== "1") {
              oldOpacity = node.style.opacity;
              baseline = Number(getComputedStyle(node).opacity);
              node.style.opacity = "1";
            }
            const emphasis = readGpuEmphasis(
              node,
              mark.seriesId,
              mark.dataIndices,
              mark.dataAt,
              baseline,
            );
            const overrides = new Map(
              emphasis?.overrides.map((item) => [item.index, item.opacity]),
            );
            for (const [i, circle] of points) {
              const opacity = String(
                overrides.get(i) ?? emphasis?.opacity ?? baseline,
              );
              if (circle.style.opacity !== opacity) {
                circle.style.opacity = opacity;
              }
            }
          };
          update();
        }
        restored.set(node, {
          mark,
          update,
          restore: () => {
            children.forEach((child) => child.remove());
            if (mark.kind === "path" && mark.gradient) {
              if (oldFill) {
                node.style.setProperty("fill", oldFill, oldFillPriority);
              } else {
                node.style.removeProperty("fill");
              }
            }
            if (mark.kind === "cloud") {
              if (oldOpacity) {
                node.style.setProperty(
                  "opacity",
                  oldOpacity,
                  oldOpacityPriority,
                );
              } else {
                node.style.removeProperty("opacity");
              }
            }
            if (value) {
              node.style.setProperty(property, value, priority);
            } else {
              node.style.removeProperty(property);
            }
          },
        });
      }
    },
    clear() {
      restored.forEach(({ restore }) => restore());
      restored.clear();
    },
  };
}
