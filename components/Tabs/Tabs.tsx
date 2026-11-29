"use client";
import clsx from "clsx";
import React, { createContext, useContext, useId, useState } from "react";

import {
  type ThemeClassNames,
  ThemePartsBoundary,
  useOwnedThemeParts,
  useThemeParts,
} from "../../styles/theming/parts";
import styles from "./Tabs.module.scss";

interface TabsContextType {
  activeTab: string;
  setActiveTab: (value: string) => void;
  baseId: string;
}

const TabsContext = createContext<TabsContextType | null>(null);

interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  classNames?: ThemeClassNames<"Tabs">;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  children: React.ReactNode;
}

export function Tabs({
  classNames,
  defaultValue,
  value,
  onValueChange,
  children,
  className,
  ...props
}: TabsProps) {
  const doomPart = useOwnedThemeParts("Tabs", classNames);
  const [internalActiveTab, setInternalActiveTab] = useState(
    defaultValue || "",
  );
  const reactId = useId();

  const isControlled = value !== undefined;
  const activeTab = isControlled ? value : internalActiveTab;

  const setActiveTab = (newValue: string) => {
    if (!isControlled) {
      setInternalActiveTab(newValue);
    }
    onValueChange?.(newValue);
  };

  return (
    <ThemePartsBoundary classNames={classNames} component="Tabs">
      {
        <TabsContext.Provider
          value={{ activeTab, setActiveTab, baseId: reactId }}
        >
          <div {...doomPart("root", { className })} {...props}>
            {children}
          </div>
        </TabsContext.Provider>
      }
    </ThemePartsBoundary>
  );
}

// CSS-hidden tabs and controls disabled by a fieldset cannot receive focus.
function canNavigateTo(tab: HTMLButtonElement) {
  if (
    tab.matches(":disabled") ||
    tab.getAttribute("aria-disabled") === "true" ||
    tab.closest("[hidden],[inert]") ||
    ["hidden", "collapse"].includes(getComputedStyle(tab).visibility)
  ) {
    return false;
  }
  for (
    let ancestor: Element | null = tab;
    ancestor;
    ancestor = ancestor.parentElement
  ) {
    if (getComputedStyle(ancestor).display === "none") {
      return false;
    }
  }
  return true;
}

interface TabsListProps extends React.HTMLAttributes<HTMLDivElement> {
  classNames?: ThemeClassNames<"Tabs">;
  children: React.ReactNode;
  align?: "left" | "right";
  /** Manual activation is useful for expensive or substantially different panels. */
  activationMode?: "automatic" | "manual";
}

export function TabsList({
  classNames,
  children,
  className,
  align = "left",
  activationMode = "automatic",
  onKeyDown,
  ...props
}: TabsListProps) {
  const doomPart = useThemeParts("Tabs", classNames, {});

  return (
    <div
      aria-label={props["aria-label"] || "Tabs"}
      aria-orientation="horizontal"
      {...doomPart("tabsList", {
        className: clsx(styles.tabsList, styles[`align-${align}`], className),
      })}
      role="tablist"
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          ![
            "Home",
            "End",
            "ArrowLeft",
            "ArrowRight",
            "ArrowUp",
            "ArrowDown",
          ].includes(event.key)
        ) {
          return;
        }
        const list = event.currentTarget;
        const target =
          event.target instanceof Element
            ? event.target.closest<HTMLElement>('[role="tab"]')
            : null;
        if (!target || target.closest('[role="tablist"]') !== list) {
          return;
        }
        const tabs = Array.from(
          list.querySelectorAll<HTMLButtonElement>('[role="tab"]'),
        ).filter(
          (tab) =>
            tab.closest('[role="tablist"]') === list && canNavigateTo(tab),
        );
        const index = tabs.indexOf(target as HTMLButtonElement);
        if (index < 0) {
          return;
        }
        const vertical = list.getAttribute("aria-orientation") === "vertical";
        const rtl = getComputedStyle(list).direction === "rtl";
        const forward = vertical
          ? "ArrowDown"
          : rtl
            ? "ArrowLeft"
            : "ArrowRight";
        const backward = vertical
          ? "ArrowUp"
          : rtl
            ? "ArrowRight"
            : "ArrowLeft";
        const next =
          event.key === "Home"
            ? 0
            : event.key === "End"
              ? tabs.length - 1
              : event.key === forward
                ? (index + 1) % tabs.length
                : event.key === backward
                  ? (index + tabs.length - 1) % tabs.length
                  : -1;
        if (next < 0) {
          return;
        }
        event.preventDefault();
        tabs[next].focus();
        if (
          activationMode === "automatic" &&
          list.ownerDocument.activeElement === tabs[next]
        ) {
          tabs[next].click();
        }
      }}
    >
      {children}
    </div>
  );
}

interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  classNames?: ThemeClassNames<"Tabs">;
  value: string;
  children: React.ReactNode;
}

export function TabsTrigger({
  classNames,
  value,
  children,
  className,
  onClick,
  ...props
}: TabsTriggerProps) {
  const doomPart = useThemeParts("Tabs", classNames, {});

  const context = useContext(TabsContext);
  if (!context) {
    throw new Error("TabsTrigger must be used within Tabs");
  }

  const isActive = context.activeTab === value;
  const triggerId = `tabs-trigger-${context.baseId}-${value}`;
  const contentId = `tabs-content-${context.baseId}-${value}`;

  return (
    <button
      aria-controls={isActive ? contentId : undefined}
      aria-selected={isActive}
      {...doomPart("tabsTrigger", {
        className: clsx(
          styles.tabsTrigger,
          isActive && styles.active,
          className,
        ),
      })}
      id={triggerId}
      role="tab"
      tabIndex={isActive ? 0 : -1}
      type="button"
      onClick={(e) => {
        if (
          props["aria-disabled"] === true ||
          props["aria-disabled"] === "true"
        ) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
        if (!e.defaultPrevented) {
          context.setActiveTab(value);
        }
      }}
      {...props}
    >
      {children}
    </button>
  );
}

interface TabsBodyProps extends React.HTMLAttributes<HTMLDivElement> {
  classNames?: ThemeClassNames<"Tabs">;
  children: React.ReactNode;
}

export function TabsBody({
  classNames,
  children,
  className,
  style,
  ...props
}: TabsBodyProps) {
  const doomPart = useThemeParts("Tabs", classNames, {});

  return (
    <div
      {...doomPart("body", { className: clsx(styles.tabsBody, className) })}
      style={style}
      {...props}
    >
      {children}
    </div>
  );
}

interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  classNames?: ThemeClassNames<"Tabs">;
  value: string;
  children: React.ReactNode;
}

export function TabsContent({
  classNames,
  value,
  children,
  className,
  ...props
}: TabsContentProps) {
  const doomPart = useThemeParts("Tabs", classNames, {});

  const context = useContext(TabsContext);
  if (!context) {
    throw new Error("TabsContent must be used within Tabs");
  }

  const isActive = context.activeTab === value;
  const triggerId = `tabs-trigger-${context.baseId}-${value}`;
  const contentId = `tabs-content-${context.baseId}-${value}`;

  if (!isActive) {
    return null;
  }

  return (
    <div
      aria-labelledby={triggerId}
      {...doomPart("tabsContent", {
        className: clsx(styles.tabsContent, className),
      })}
      id={contentId}
      role="tabpanel"
      tabIndex={0}
      {...props}
    >
      {children}
    </div>
  );
}
