import { describe, expect, it } from "vitest";
import {
  createInitialMobileNavScrollState,
  nextMobileNavScrollState,
} from "./nav-scroll";

describe("nextMobileNavScrollState", () => {
  it("stays visible near the top of the page", () => {
    let state = createInitialMobileNavScrollState(0);
    state = nextMobileNavScrollState(state, 20, 1000);
    expect(state.hidden).toBe(false);
    state = nextMobileNavScrollState(state, 40, 1000);
    expect(state.hidden).toBe(false);
  });

  it("hides after scrolling down past the threshold", () => {
    let state = createInitialMobileNavScrollState(0);
    state = nextMobileNavScrollState(state, 45, 1000);
    expect(state.hidden).toBe(false);
    state = nextMobileNavScrollState(state, 80, 1000);
    expect(state.hidden).toBe(true);
  });

  it("ignores tiny upward jitter and reveals on deliberate upward scroll", () => {
    let state = createInitialMobileNavScrollState(0);
    state = nextMobileNavScrollState(state, 120, 1000);
    expect(state.hidden).toBe(true);

    // 4px upward jitter should not reveal
    state = nextMobileNavScrollState(state, 116, 1000);
    expect(state.hidden).toBe(true);

    // Reaching 8px+ upward travel reveals the bar
    state = nextMobileNavScrollState(state, 111, 1000);
    expect(state.hidden).toBe(false);
  });

  it("reveals again when returning to the top of the page", () => {
    let state = createInitialMobileNavScrollState(0);
    state = nextMobileNavScrollState(state, 200, 1000);
    expect(state.hidden).toBe(true);

    state = nextMobileNavScrollState(state, 10, 1000);
    expect(state.hidden).toBe(false);
  });

  it("clamps iOS bottom rubber-band overscroll so it does not flicker back open", () => {
    let state = createInitialMobileNavScrollState(0);
    state = nextMobileNavScrollState(state, 800, 800);
    expect(state.hidden).toBe(true);

    // Overscroll past maxScrollY and bounce back to maxScrollY
    state = nextMobileNavScrollState(state, 840, 800);
    expect(state.hidden).toBe(true);
    state = nextMobileNavScrollState(state, 800, 800);
    expect(state.hidden).toBe(true);
  });
});
