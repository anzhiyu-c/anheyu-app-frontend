import type { RecentArticle } from "@/types/article";
import type { SiteConfigData } from "@/types/site-config";

export type RecentArticlesSource = RecentArticle[] | Promise<RecentArticle[]>;

// 配置缺省时保留默认展示，兼容后台返回的字符串开关。
export function isRecentPostEnabled(config: SiteConfigData | null): boolean {
  const enabled = config?.sidebar?.recentPost?.enable;
  return enabled !== false && enabled !== "false";
}
