import { revalidatePath } from "next/cache";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllEnvs();
});

describe("POST /revalidate", () => {
  it.each([
    { body: { article: "AbC", articleID: "Post42" }, ids: ["AbC", "Post42"] },
    { body: { article: "AbC" }, ids: ["AbC"] },
    { body: { articleID: "Post42" }, ids: ["Post42"] },
    { body: { article: "AbC", articleID: "AbC" }, ids: ["AbC"] },
  ])("按具体 URL 刷新文章和文档，不重复刷新或清空全站：$body", async ({ body, ids }) => {
    // 路由在模块加载时读取配置。
    vi.stubEnv("REVALIDATE_TOKEN", "test-only");
    const { POST } = await import("./route");
    const response = await POST(
      new NextRequest("http://localhost/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-revalidate-token": "test-only" },
        body: JSON.stringify(body),
      })
    );

    expect(response.status).toBe(200);
    const details = vi.mocked(revalidatePath).mock.calls.filter(([path]) =>
      path.startsWith("/posts/") || path.startsWith("/doc/")
    );
    expect(details).toHaveLength(ids.length * 2);
    for (const id of ids) {
      expect(revalidatePath).toHaveBeenCalledWith(`/posts/${id}`);
      expect(revalidatePath).toHaveBeenCalledWith(`/doc/${id}`);
    }
    expect(revalidatePath).not.toHaveBeenCalledWith("/", "layout");
  });
});
