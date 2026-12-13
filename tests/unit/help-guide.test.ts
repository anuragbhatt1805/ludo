import { describe, expect, it } from "vitest";
import { GUIDE_SECTIONS } from "@/components/HelpGuideDrawer";

describe("HelpGuideDrawer rules content", () => {
  it("covers all core game flow and custom rule sections with sub-items", () => {
    const ids = GUIDE_SECTIONS.map((s) => s.id);
    expect(ids).toEqual([
      "flow",
      "ghar-safe",
      "pairs",
      "capture",
      "bonus-sixes",
      "goal-controls",
    ]);

    for (const section of GUIDE_SECTIONS) {
      expect(section.title.length).toBeGreaterThan(0);
      expect(section.items.length).toBeGreaterThanOrEqual(3);
      for (const item of section.items) {
        expect(item.title.length).toBeGreaterThan(0);
        expect(item.description.length).toBeGreaterThan(10);
      }
    }
  });
});
