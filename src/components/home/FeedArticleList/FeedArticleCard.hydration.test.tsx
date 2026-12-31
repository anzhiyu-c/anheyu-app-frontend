import { act } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteConfigProvider } from "@/providers/site-config-provider";
import type { FeedItem } from "@/types/article";
import { FeedArticleCard } from "./FeedArticleCard";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

const article: FeedItem = {
  id: "post-20",
  item_type: "article",
  title: "水合测试文章",
  cover_url: "/cover.webp",
  created_at: "2026-01-01T00:00:00Z",
};

function renderCard() {
  return (
    <SiteConfigProvider initialSiteConfig={{}}>
      <FeedArticleCard article={article} />
    </SiteConfigProvider>
  );
}

describe("FeedArticleCard hydration", () => {
  let root: Root | null = null;
  let container: HTMLDivElement | null = null;

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    localStorage.clear();
    container = document.createElement("div");
    document.body.appendChild(container);
  });

  afterEach(async () => {
    await act(async () => {
      root?.unmount();
    });
    root = null;
    container?.remove();
    container = null;
  });

  async function hydrateCard(readArticles: string[]) {
    localStorage.setItem("read_articles", JSON.stringify(readArticles));

    const markup = renderToString(renderCard());
    container!.appendChild(document.createRange().createContextualFragment(markup));
    const titleNode = container!.querySelector("h2");
    expect(titleNode?.textContent).toBe(article.title);

    const recoverableErrors: unknown[] = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () => {
      root = hydrateRoot(container!, renderCard(), {
        onRecoverableError: error => recoverableErrors.push(error),
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(recoverableErrors).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
    return { titleNode };
  }

  it("清空阅读记录时水合无错误并保留标题节点", async () => {
    const { titleNode } = await hydrateCard([]);

    expect(container!.querySelector("h2")).toBe(titleNode);
    expect(container!.textContent).toContain("未读");
  });

  it("已读文章水合无错误、保留标题节点，接管后不再显示未读", async () => {
    const markup = renderToString(renderCard());
    expect(markup).toContain("未读");

    const { titleNode } = await hydrateCard([article.id]);

    expect(container!.querySelector("h2")).toBe(titleNode);
    expect(container!.textContent).not.toContain("未读");
  });
});
