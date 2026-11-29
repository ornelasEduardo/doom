import "../../../styles/globals.scss";

import { cleanup, render } from "@testing-library/react";
import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { userEvent } from "vitest/browser";

import { Chart } from "../../../components/Chart/Chart";
import { updateGpuDimming } from "../../../components/Chart/rendering/gpu-effects";
import { registerGpuMark } from "../../../components/Chart/rendering/scene";
import { DesignSystemProvider } from "../../../DesignSystemProvider";
import { compositedPixel } from "./composited-pixel";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function noAdapter() {
  if (navigator.gpu) {
    vi.spyOn(navigator.gpu, "requestAdapter").mockResolvedValue(null);
  }
}
it("paints native marks when no adapter is available", async () => {
  noAdapter();
  const host = document.createElement("div");
  host.innerHTML =
    '<svg width="100" height="100"><circle data-chart-gpu-mark="point" cx="50" cy="50" r="15" fill="rgb(255, 0, 0)" /></svg>';
  document.body.append(host);
  const node = host.querySelector("circle")!;
  const release = registerGpuMark(node, {
    kind: "point",
    x: 50,
    y: 50,
    radius: 15,
  });
  try {
    await expect
      .poll(() => host.querySelector("canvas")?.dataset.chartGpu)
      .toBe("fallback");
    const box = node.getBoundingClientRect();
    const pixel = await compositedPixel(
      box.x + box.width / 2,
      box.y + box.height / 2,
    );
    expect(pixel[0]).toBeGreaterThan(240);
    expect(pixel[1]).toBeLessThan(20);
    expect(host.querySelector('[role="status"]')).toBeNull();
  } finally {
    release();
    host.remove();
  }
});
it.each(["line", "area", "bar", "scatter"] as const)(
  "keeps %s visible and keyboard accessible without WebGPU",
  async (type) => {
    noAdapter();
    const view = render(
      <DesignSystemProvider>
        <Chart.Root
          data={[
            { x: 0, y: 2 },
            { x: 1, y: 8 },
            { x: 2, y: 4 },
          ]}
          style={{ width: 600, height: 400 }}
          type={type}
          x="x"
          y="y"
        >
          <Chart.Plot>
            <Chart.Series label="Measurements" type={type} />
          </Chart.Plot>
        </Chart.Root>
      </DesignSystemProvider>,
    );
    await expect
      .poll(
        () =>
          view.container.querySelector<HTMLCanvasElement>("[data-chart-gpu]")
            ?.dataset.chartGpu,
      )
      .toBe("fallback");
    const marks = view.container.querySelectorAll<SVGElement>(
      "[data-chart-gpu-mark]",
    );
    expect(marks.length).toBeGreaterThan(0);
    for (const node of marks) {
      await expect
        .poll(() => getComputedStyle(node).filter)
        .toMatch(/^(none|brightness\([\d.]+\))$/);
    }

    view.container
      .querySelector<HTMLElement>("[data-chart-container]")!
      .focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect
      .poll(
        () => view.container.querySelector("[data-chart-tooltip]")?.textContent,
      )
      .toContain("2");
  },
);

it("paints compact scatter points, updates emphasis, and removes generated geometry", async () => {
  noAdapter();
  const host = document.createElement("div");
  host.innerHTML =
    '<svg width="120" height="100"><g data-chart-gpu-mark="cloud" fill="red"><circle data-chart-gpu-selector-proxy="" r="0"/></g></svg>';
  document.body.append(host);
  const group = host.querySelector("g")!;
  const release = registerGpuMark(group, {
    kind: "cloud",
    seriesId: "points",
    dataIndices: new Int32Array([0, 1]),
    positions: new Float32Array([30, 40, 80, 40]),
    radii: new Float32Array([10, 10]),
    radius: 6,
  });
  try {
    await expect
      .poll(
        () => group.querySelectorAll("[data-chart-svg-fallback] circle").length,
      )
      .toBe(2);
    const box = host.querySelector("svg")!.getBoundingClientRect();
    expect(await compositedPixel(box.x + 30, box.y + 40)).toEqual([
      255, 0, 0, 255,
    ]);
    updateGpuDimming(group, 1, {
      selector: "circle",
      targets: [
        {
          seriesId: "points",
          dataIndex: 1,
          data: {},
          coordinate: { x: 80, y: 40 },
        },
      ],
      opacity: 0.2,
    });
    await expect
      .poll(
        () =>
          group.querySelector<SVGElement>("[data-chart-svg-fallback] circle")
            ?.style.opacity,
      )
      .toBe("0.2");
    expect(
      group.querySelectorAll<SVGElement>("[data-chart-svg-fallback] circle")[1]
        .style.opacity,
    ).toBe("1");
  } finally {
    updateGpuDimming(group, 1);
    release();
    await Promise.resolve();
  }
  expect(group.querySelector("[data-chart-svg-fallback]")).toBeNull();
  expect(group.style.opacity).toBe("");
  host.remove();
});

it("keeps a changed area color and restores the latest declaration on cleanup", async () => {
  noAdapter();
  const host = document.createElement("div");
  host.innerHTML =
    '<svg width="100" height="100"><path data-chart-gpu-mark="path" d="M10 10L90 10L90 90Z" style="fill: red"/></svg>';
  document.body.append(host);
  const path = host.querySelector("path")!;
  const release = registerGpuMark(path, {
    kind: "path",
    contours: [],
    gradient: { startOpacity: 0.4, endOpacity: 0 },
  });
  try {
    await expect
      .poll(() => host.querySelector("stop")?.style.stopColor)
      .toBe("red");
    path.style.fill = "blue";
    await expect
      .poll(() => host.querySelector("stop")?.style.stopColor)
      .toBe("blue");
  } finally {
    release();
    await Promise.resolve();
  }
  expect(path.style.fill).toBe("blue");
  expect(host.querySelector("linearGradient")).toBeNull();
  host.remove();
});
