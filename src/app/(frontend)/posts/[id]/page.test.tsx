import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PostDetailPage from "./page";

// 保留真实侧栏和卡片，省去正文中的评论、主题和滚动等依赖。
vi.mock("@/components/post", async () => ({
  PostDetailContent: (await import("@/components/post/Sidebar")).PostSidebar,
}));
vi.mock("@/components/post/Sidebar/CardToc", () => ({ CardToc: () => <nav>文章目录</nav> }));

const params = Promise.resolve({ id: "current" });
const article = { id: "current", title: "当前文章", content_html: "<h2>正文</h2>" };

function mockBackend(enable: boolean | string | undefined, list: () => Promise<Response>) {
  const fetchList = vi.fn(list);
  vi.stubGlobal("fetch", async (url: string) => {
    switch (new URL(url).pathname) {
      case "/api/public/site-config":
        return Response.json({ data: { sidebar: { recentPost: { enable } } } });
      case "/api/public/articles/current":
        return Response.json({ code: 200, data: article });
      case "/api/public/articles":
        return fetchList();
      default:
        throw new Error(`Unexpected request: ${url}`);
    }
  });
  return fetchList;
}

async function renderPage() {
  const page = await PostDetailPage({ params });
  await act(async () => {
    render(page);
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("文章页最近发布", () => {
  it.each([false, "false"])("关闭时不请求列表（%j）", async enable => {
    const list = mockBackend(enable, async () => Response.json({ code: 200, data: { list: [] } }));
    await renderPage();
    expect(screen.getByText("文章目录")).toBeInTheDocument();
    expect(list).not.toHaveBeenCalled();
  });

  it("列表未返回时先渲染目录，返回后再显示其他文章", async () => {
    let resolveList!: (response: Response) => void;
    const pending = new Promise<Response>(resolve => {
      resolveList = resolve;
    });
    const list = mockBackend(undefined, () => pending);
    await renderPage();
    expect(screen.getByText("文章目录")).toBeInTheDocument();
    expect(screen.queryByText("最近发布")).not.toBeInTheDocument();

    const other = { id: "other", title: "另一篇文章", abbrlink: "AbC", created_at: "2026-01-01" };
    await act(async () => {
      resolveList(Response.json({ code: 200, data: { list: [article, other] } }));
    });
    expect((await screen.findByText(other.title)).closest("a")).toHaveAttribute("href", "/posts/AbC");
    expect(screen.queryByText(article.title)).not.toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["请求失败", new Response(null, { status: 503 })],
    ["列表为空", Response.json({ code: 200, data: { list: [] } })],
  ] as const)("%s 时不显示卡片，也不影响目录", async (_, response) => {
    const list = mockBackend(true, async () => response);
    await renderPage();
    expect(list).toHaveBeenCalledTimes(1);
    expect(screen.getByText("文章目录")).toBeInTheDocument();
    expect(screen.queryByText("最近发布")).not.toBeInTheDocument();
  });
});
