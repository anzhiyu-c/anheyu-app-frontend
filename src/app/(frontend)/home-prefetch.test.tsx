// @vitest-environment node

import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FeedArticleList } from "@/components/home/FeedArticleList";
import { feedListQueryOptions } from "@/hooks/queries/use-articles";
import { articleApi } from "@/lib/api/article";
import { createQueryClient } from "@/lib/query-client";
import { fetchSiteConfigForSeo } from "@/lib/seo";
import { SiteConfigProvider } from "@/providers/site-config-provider";

vi.mock("@/components/home", () => ({
  HomePageContent: () => null,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/lib/api/article", () => ({
  articleApi: {
    getFeedList: vi.fn(),
    getHomeArticles: vi.fn(async () => []),
    getCategoryList: vi.fn(async () => []),
    getTagList: vi.fn(async () => []),
    getArchiveList: vi.fn(async () => []),
  },
}));

vi.mock("@/lib/seo", async importOriginal => {
  const actual = await importOriginal<typeof import("@/lib/seo")>();
  return {
    ...actual,
    fetchSiteConfigForSeo: vi.fn(),
  };
});

import HomePage from "./page";

describe("homepage SSR prefetch pagination", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("按站点配置的非默认每页数量预取首页列表", async () => {
    vi.mocked(fetchSiteConfigForSeo).mockResolvedValue({
      post: { default: { page_size: 20 } },
    });
    vi.mocked(articleApi.getFeedList).mockResolvedValue({
      list: [],
      total: 0,
      page: 1,
      page_size: 20,
    });

    const element = await HomePage();

    expect(articleApi.getFeedList).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      category: undefined,
      tag: undefined,
    });

    const main = element as React.ReactElement<{ children: ReactNode[] }>;
    const hydrationBoundary = main.props.children[1] as React.ReactElement<{
      state: { queries: Array<{ queryKey: unknown }> };
    }>;
    expect(hydrationBoundary.props.state.queries.map(query => query.queryKey)).toContainEqual([
      "articles",
      "feed",
      { page: 1, pageSize: 20, category: undefined, tag: undefined },
    ]);
  });

  it("FeedArticleList 首屏按初始配置的 20 篇分页读取已水合缓存", () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(
      feedListQueryOptions({ page: 1, pageSize: 20, category: undefined, tag: undefined }).queryKey,
      {
        list: [
          {
            id: "article-20",
            item_type: "article",
            title: "按二十篇分页的文章",
            cover_url: "",
            created_at: "2026-01-01T00:00:00Z",
          },
        ],
        total: 1,
        page: 1,
        page_size: 20,
      }
    );

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <SiteConfigProvider initialSiteConfig={{ post: { default: { page_size: 20 } } }}>
          <FeedArticleList />
        </SiteConfigProvider>
      </QueryClientProvider>
    );

    expect(html).toContain("按二十篇分页的文章");
  });
});
