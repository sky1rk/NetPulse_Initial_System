import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import indexHtml from "../../index.html?raw";
import AppShell from "../components/AppShell";

vi.mock("../components/Access", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../components/Access")>()),
  AccessControl: () => null,
}));

const preferenceKey = "hopzy.theme";

function bootstrapTheme() {
  const page = new DOMParser().parseFromString(indexHtml, "text/html");
  const bootstrap = page.querySelector("head script:not([src])")?.textContent;
  expect(bootstrap).toBeTruthy();
  // Exercise the same pre-render script the browser runs before loading React.
  new Function("document", "localStorage", bootstrap!)(document, localStorage);
}

beforeEach(() => {
  const preferences = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => preferences.get(key) ?? null,
    setItem: (key: string, value: string) => preferences.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.documentElement.dataset.theme;
});

describe("application theme", () => {
  it("starts in dark mode without a saved preference", () => {
    bootstrapTheme();
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("reads a preference stored before the rename", () => {
    localStorage.setItem("netpulse.theme", "light");
    bootstrapTheme();
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  it("restores the light theme chosen with the app toggle", () => {
    bootstrapTheme();
    render(<MemoryRouter><AppShell /></MemoryRouter>);

    fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));

    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(localStorage.getItem(preferenceKey)).toBe("light");
    delete document.documentElement.dataset.theme;
    bootstrapTheme();
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });
});
