import "../../../styles/globals.scss";

import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, expect, it } from "vitest";
import { userEvent } from "vitest/browser";

import {
  Tabs,
  TabsBody,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "../../../components/Tabs/Tabs";

afterEach(cleanup);
it.each(["automatic", "manual"] as const)(
  "%s keyboard activation works in the browser",
  async (mode) => {
    render(
      <Tabs defaultValue="chart">
        <TabsList activationMode={mode}>
          <TabsTrigger value="chart">Chart</TabsTrigger>
          <TabsTrigger disabled value="disabled">
            Unavailable
          </TabsTrigger>
          <TabsTrigger value="records">Records</TabsTrigger>
        </TabsList>
        <TabsBody>
          <TabsContent value="chart">Chart content</TabsContent>
          <TabsContent value="records">Record content</TabsContent>
        </TabsBody>
      </Tabs>,
    );
    const chart = screen.getByRole("tab", { name: "Chart" }),
      records = screen.getByRole("tab", { name: "Records" });
    await userEvent.click(chart);
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(records);
    expect(records.getAttribute("aria-selected")).toBe(
      mode === "automatic" ? "true" : "false",
    );
    await userEvent.keyboard("{Enter}");
    expect(records.getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("tabpanel").textContent).toBe("Record content");
    await userEvent.keyboard("{Home}");
    expect(document.activeElement).toBe(chart);
  },
);

it("skips CSS-hidden tabs and disabled fieldsets without activating them", async () => {
  render(
    <Tabs defaultValue="first">
      <TabsList>
        <TabsTrigger value="first">First</TabsTrigger>
        <span style={{ display: "none" }}>
          <TabsTrigger value="hidden">Hidden</TabsTrigger>
        </span>
        <TabsTrigger style={{ visibility: "hidden" }} value="invisible">
          Invisible
        </TabsTrigger>
        <fieldset disabled>
          <TabsTrigger value="disabled">Disabled by fieldset</TabsTrigger>
        </fieldset>
        <TabsTrigger value="last">Last</TabsTrigger>
      </TabsList>
    </Tabs>,
  );
  await userEvent.click(screen.getByRole("tab", { name: "First" }));
  await userEvent.keyboard("{ArrowRight}");
  const last = screen.getByRole("tab", { name: "Last" });
  expect(document.activeElement).toBe(last);
  expect(last.getAttribute("aria-selected")).toBe("true");
});
