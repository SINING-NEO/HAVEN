import { afterEach, describe, expect, it, vi } from "vitest";
import { webglAvailable } from "./webgl";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("webglAvailable", () => {
  it("releases the probe context so it does not count against the browser limit", () => {
    const loseContext = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      getExtension: () => ({ loseContext }),
    } as unknown as WebGL2RenderingContext);
    expect(webglAvailable()).toBe(true);
    expect(loseContext).toHaveBeenCalledOnce();
  });

  it("reports false when no WebGL context is available", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    expect(webglAvailable()).toBe(false);
  });
});
