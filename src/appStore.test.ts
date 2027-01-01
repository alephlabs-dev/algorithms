import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppStore, selectLastIndex } from "@/appStore";
import { slices } from "@/modules/engine";
import { applyRoute, searchFor } from "@/navigation";
import { HOME, MODULES, moduleRoute, routePath, type Route } from "@/routes";
import { readLocation } from "@/urlState";

const open = (route: Route, search = "") =>
  createAppStore({ url: readLocation(routePath(route), search), isMobile: false, isPortrait: false, theme: "dark" });

describe("building runs on first use", () => {
  beforeEach(() => {
    for (const module of MODULES) vi.spyOn(slices[module], "hydrate");
  });
  afterEach(() => vi.restoreAllMocks());

  const built = () => MODULES.filter((m) => vi.mocked(slices[m].hydrate).mock.calls.length > 0);

  it.each(MODULES)("opens %s without building the other modules", (module) => {
    const app = open(moduleRoute(module, "start"));
    expect(selectLastIndex(app.getState())).toBeGreaterThan(0);
    expect(built()).toEqual([module]);
  });

  it("builds nothing on the landing page and uses the screen at first visit", () => {
    const app = open(HOME);
    app.getState().setIsMobile(true);
    app.getState().setIsPortrait(true);
    app.getState().setStageAspect(1.5);
    expect(searchFor(app.getState())).toBe("");
    expect(built()).toEqual([]);

    applyRoute(app, moduleRoute("mazes", "start"));
    const { run } = app.getState().mazes;
    expect(run.rows).toBeGreaterThan(run.cols);
    expect(built()).toEqual(["mazes"]);
    expect(slices.mazes.hydrate).toHaveBeenCalledOnce();
  });

  it("preserves fields when a slice is spread or patched before navigation", () => {
    const app = open(HOME, "?seed=9ix&size=10");
    const copy = { ...app.getState().sorting };
    expect(copy.size).toBe(10);
    expect(copy.seed).toBe(12345);
    expect(copy.run).toBe(app.getState().sorting.run);
    app.getState().actions.sorting.setSize(20);
    expect(app.getState().sorting.size).toBe(20);
    expect(copy.size).toBe(10);
    expect(built()).toEqual(["sorting"]);
    expect(slices.sorting.hydrate).toHaveBeenCalledOnce();
  });

  it("keeps a linked input when switching views, leaving and returning", () => {
    const app = open(moduleRoute("sorting", "algorithm", "insertion"), "?seed=9ix&size=10");
    const search = searchFor(app.getState());
    app.getState().setView("race");
    applyRoute(app, moduleRoute("graphs", "start"));
    applyRoute(app, moduleRoute("sorting", "algorithm", "insertion"));
    expect(searchFor(app.getState())).toBe(search);
    expect(built()).toHaveLength(2);
    expect(slices.sorting.hydrate).toHaveBeenCalledOnce();
    expect(slices.graphs.hydrate).toHaveBeenCalledOnce();
  });
});
