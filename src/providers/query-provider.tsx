"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState, type ReactNode } from "react";
import { createQueryClient } from "@/lib/query-client";

// 浏览器端单例
let browserQueryClient: QueryClient | undefined = undefined;

/**
 * 获取 QueryClient 实例
 * 服务端每次创建新实例，客户端使用单例
 */
function getQueryClient() {
  if (typeof window === "undefined") {
    // 服务端：每次创建新实例
    return createQueryClient();
  } else {
    // 客户端：使用单例
    if (!browserQueryClient) {
      browserQueryClient = createQueryClient();
    }
    return browserQueryClient;
  }
}

interface QueryProviderProps {
  children: ReactNode;
}

/**
 * TanStack Query Provider
 *
 * 用于提供数据查询和缓存功能
 */
export function QueryProvider({ children }: QueryProviderProps) {
  // 使用 useState 确保在 SSR 中每个请求获得独立的 QueryClient
  // 在客户端使用单例以保持缓存一致性
  const [queryClient] = useState(() => getQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {/* 仅在开发环境显示 DevTools */}
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
      )}
    </QueryClientProvider>
  );
}

/**
 * 导出 queryClient 获取函数（用于服务端预取数据）
 */
export { getQueryClient };
