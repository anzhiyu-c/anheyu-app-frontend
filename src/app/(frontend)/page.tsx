/*
 * @Description:
 * @Author: 安知鱼
 * @Date: 2026-01-31 14:55:41
 * @LastEditTime: 2026-01-31 17:19:44
 * @LastEditors: 安知鱼
 */
import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { HomePageContent } from "@/components/home";
import {
  archivesQueryOptions,
  categoriesQueryOptions,
  feedListQueryOptions,
  homeArticlesQueryOptions,
  tagsQueryOptions,
} from "@/hooks/queries/use-articles";
import { createQueryClient } from "@/lib/query-client";
import { buildPageMetadata, fetchSiteConfigForSeo, resolveSeoSiteInfo } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const siteConfig = await fetchSiteConfigForSeo();
  const site = resolveSeoSiteInfo(siteConfig);
  const homepageTitle = site.description ? `${site.siteName} - ${site.description}` : site.siteName;

  return buildPageMetadata({
    title: homepageTitle,
    path: "/",
    absoluteTitle: true,
    siteConfig,
  });
}

export default async function HomePage() {
  const siteConfig = await fetchSiteConfigForSeo();
  // 与 FeedArticleList 内保持同一取值逻辑，确保 Query Key 完全一致，前端水合后不再重复请求
  const configuredPageSize = siteConfig?.post?.default?.page_size;
  const pageSize = (configuredPageSize || 12) as number;
  const queryClient = createQueryClient();

  await Promise.all([
    queryClient.prefetchQuery(
      feedListQueryOptions({ page: 1, pageSize, category: undefined, tag: undefined })
    ),
    queryClient.prefetchQuery(homeArticlesQueryOptions()),
    queryClient.prefetchQuery(categoriesQueryOptions()),
    queryClient.prefetchQuery(tagsQueryOptions("count")),
    queryClient.prefetchQuery(archivesQueryOptions()),
  ]);

  return (
    <main className="relative">
      {/* 噪点纹理 - 全局覆盖 */}
      <div className="noise-overlay" />

      {/* 首页内容（带 Framer Motion 动画） */}
      <HydrationBoundary state={dehydrate(queryClient)}>
        <HomePageContent />
      </HydrationBoundary>
    </main>
  );
}
