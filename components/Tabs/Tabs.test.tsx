import "@testing-library/jest-dom";

import { fireEvent, render, screen } from "@testing-library/react";
import React from "react";
import { describe, expect, it, vi } from "vitest";

import { Tabs, TabsBody, TabsContent, TabsList, TabsTrigger } from "./Tabs";

describe("Tabs Component", () => {
  it("should render default tab with correct roles", () => {
    render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsBody>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </TabsBody>
      </Tabs>,
    );

    expect(screen.getByRole("tablist")).toBeInTheDocument();

    const tab1 = screen.getByRole("tab", { name: "Tab 1" });
    const tab2 = screen.getByRole("tab", { name: "Tab 2" });

    expect(tab1).toHaveAttribute("aria-selected", "true");
    expect(tab2).toHaveAttribute("aria-selected", "false");

    const panel1 = screen.getByRole("tabpanel");
    expect(panel1).toHaveTextContent("Content 1");
    expect(panel1).toHaveAttribute("aria-labelledby", tab1.id);
  });

  it("should switch tabs on click", () => {
    render(
      <Tabs defaultValue="tab1">
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsBody>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </TabsBody>
      </Tabs>,
    );

    fireEvent.click(screen.getByText("Tab 2"));
    expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
    expect(screen.getByText("Content 2")).toBeInTheDocument();
  });

  it("should work in controlled mode", () => {
    const handleValueChange = vi.fn();
    const { rerender } = render(
      <Tabs value="tab1" onValueChange={handleValueChange}>
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsBody>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </TabsBody>
      </Tabs>,
    );

    expect(screen.getByText("Content 1")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Tab 2"));
    expect(handleValueChange).toHaveBeenCalledWith("tab2");

    // Should not change content until prop updates
    expect(screen.getByText("Content 1")).toBeInTheDocument();

    // Re-render with new value
    rerender(
      <Tabs value="tab2" onValueChange={handleValueChange}>
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
        </TabsList>
        <TabsBody>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </TabsBody>
      </Tabs>,
    );

    expect(screen.getByText("Content 2")).toBeInTheDocument();
  });
});

describe("Tabs keyboard navigation", () => {
  function fixture(
    props: React.ComponentProps<typeof TabsList> = { children: null },
  ) {
    return (
      <Tabs defaultValue="first">
        <TabsList {...props}>
          <TabsTrigger value="first">First</TabsTrigger>
          <TabsTrigger disabled value="disabled">
            Disabled
          </TabsTrigger>
          <TabsTrigger value="last">Last</TabsTrigger>
        </TabsList>
        <TabsBody>
          <TabsContent value="first">First panel</TabsContent>
          <TabsContent value="last">Last panel</TabsContent>
        </TabsBody>
      </Tabs>
    );
  }
  it("arrows skip disabled tabs, select, and wrap", () => {
    render(fixture());
    const first = screen.getByRole("tab", { name: "First" });
    const last = screen.getByRole("tab", { name: "Last" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(last).toHaveFocus();
    expect(last).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(last, { key: "ArrowRight" });
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute("aria-selected", "true");
  });
  it("manual activation moves focus without mounting another panel", () => {
    render(fixture({ activationMode: "manual", children: null }));
    const first = screen.getByRole("tab", { name: "First" });
    const last = screen.getByRole("tab", { name: "Last" });
    first.focus();
    fireEvent.keyDown(first, { key: "End" });
    expect(last).toHaveFocus();
    expect(first).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("Last panel")).not.toBeInTheDocument();
    fireEvent.click(last);
    expect(last).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(last, { key: "Home" });
    expect(first).toHaveFocus();
  });
  it("respects a consumer cancelling keyboard navigation", () => {
    render(fixture({ onKeyDown: (e) => e.preventDefault(), children: null }));
    const first = screen.getByRole("tab", { name: "First" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(first).toHaveFocus();
  });
  it("uses vertical arrows only for vertical lists", () => {
    render(fixture({ "aria-orientation": "vertical", children: null }));
    const first = screen.getByRole("tab", { name: "First" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowRight" });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(screen.getByRole("tab", { name: "Last" })).toHaveFocus();
  });
  it("reverses horizontal navigation for right-to-left lists", () => {
    render(fixture({ style: { direction: "rtl" }, children: null }));
    const first = screen.getByRole("tab", { name: "First" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Last" })).toHaveFocus();
  });
});

describe("Tabs activation guards", () => {
  it("lets a consumer cancel selection before the active value changes", () => {
    const change = vi.fn();
    render(
      <Tabs defaultValue="first" onValueChange={change}>
        <TabsList>
          <TabsTrigger value="first">First</TabsTrigger>
          <TabsTrigger
            value="cancelled"
            onClick={(event) => event.preventDefault()}
          >
            Cancelled
          </TabsTrigger>
          <TabsTrigger aria-disabled="true" value="unavailable">
            Unavailable
          </TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    fireEvent.click(screen.getByRole("tab", { name: "Cancelled" }));
    fireEvent.click(screen.getByRole("tab", { name: "Unavailable" }));
    expect(change).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: "First" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
  it("distinguishes RTL direction with three enabled tabs", () => {
    render(
      <Tabs defaultValue="first">
        <TabsList style={{ direction: "rtl" }}>
          <TabsTrigger value="first">First</TabsTrigger>
          <TabsTrigger value="middle">Middle</TabsTrigger>
          <TabsTrigger value="last">Last</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    const first = screen.getByRole("tab", { name: "First" });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(screen.getByRole("tab", { name: "Middle" })).toHaveFocus();
  });
});
