import { defineConfig } from "vitest/config";

import base from "./vitest.overlays.config";

export default defineConfig({
  ...base,
  test: { ...base.test, include: ["tests/browser/Tabs/*.test.tsx"] },
});
