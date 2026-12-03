import { clearDelay, shouldClear } from "./clipboard";

describe("clipboard auto-clear (async/cancellation rules)", () => {
  it("TTL=0 disables clearing", () => {
    expect(clearDelay(0)).toBeNull();
  });

  it("positive TTL becomes a delay in ms", () => {
    expect(clearDelay(30)).toBe(30000);
    expect(clearDelay(1)).toBe(1000);
  });

  it("clears only when clipboard content is unchanged", () => {
    expect(shouldClear("pw", "pw")).toBe(true);
    expect(shouldClear("other", "pw")).toBe(false);
    expect(shouldClear("", "pw")).toBe(false);
  });
});
