import { QueryClient } from "@tanstack/react-query";

/**
 * 创建 QueryClient 配置。
 *
 * 配置说明：
 * - staleTime: 数据多久后变为"陈旧"状态（5 分钟）
 * - gcTime: 浏览器缓存保留 1 小时，服务端关闭查询回收定时器
 * - refetchOnWindowFocus: 窗口聚焦时不自动刷新（避免不必要的请求）
 * - retry: 失败重试次数
 * - refetchOnMount: 挂载时不自动请求（配合 SSR 预取水合的数据直接消费）
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5,
        // SSR 每次创建独立客户端，避免定时器把请求对象保留 1 小时。
        gcTime: typeof window === "undefined" ? Infinity : 1000 * 60 * 60,
        refetchOnWindowFocus: false,
        retry: 1,
        // 在 SSR 时不自动获取数据
        refetchOnMount: false,
      },
      mutations: {
        retry: 0,
      },
    },
  });
}
