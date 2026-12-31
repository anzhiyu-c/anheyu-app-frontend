import { describe, expect, it } from "vitest";
import { formatDate, formatDateCN, formatDateTimeParts } from "./date";

describe("date utils (Asia/Shanghai)", () => {
  it("formatDate 固定按东八区输出日期，避免跨时区水合不一致", () => {
    expect(formatDate("2026-01-13T16:50:30Z")).toBe("2026-01-14");
    expect(formatDate("2020-04-16T22:40:15Z")).toBe("2020-04-17");
    expect(formatDate("invalid")).toBe("");
    expect(formatDate("")).toBe("");
  });

  it("formatDateCN 按东八区输出中文日期", () => {
    expect(formatDateCN("2026-01-13T16:50:30Z")).toBe("2026年1月14日");
  });

  it("formatDateTimeParts 按东八区拆分日期与时间", () => {
    expect(formatDateTimeParts("2026-01-13T16:50:30Z")).toEqual({
      date: "2026-01-14",
      time: "00:50",
    });
    expect(formatDateTimeParts("not-a-date")).toEqual({ date: "-", time: "" });
  });
});
