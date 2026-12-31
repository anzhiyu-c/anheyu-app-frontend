"use client";

import { useState, type ReactNode } from "react";
import { createSiteConfigStore, SiteConfigStoreContext } from "@/store/site-config-store";
import type { SiteConfigData } from "@/types/site-config";

interface SiteConfigProviderProps {
  children: ReactNode;
  /** 服务端已读取的站点配置，用于首屏直接渲染并避免水合后二次拉取造成布局抖动 */
  initialSiteConfig?: SiteConfigData | null;
}

/**
 * 为当前服务端请求 / 客户端页面树创建独立的站点配置 store。
 * 初始配置直接作为 store 初始状态，服务端渲染与水合首次渲染读取同一快照。
 */
export function SiteConfigProvider({ children, initialSiteConfig }: SiteConfigProviderProps) {
  const [store] = useState(() => createSiteConfigStore(initialSiteConfig));

  return <SiteConfigStoreContext.Provider value={store}>{children}</SiteConfigStoreContext.Provider>;
}
