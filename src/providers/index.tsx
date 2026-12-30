/*
 * @Description:
 * @Author: 安知鱼
 * @Date: 2026-01-30 16:54:59
 * @LastEditTime: 2026-02-04 10:51:16
 * @LastEditors: 安知鱼
 */
"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { useSiteConfigStore } from "@/store/site-config-store";
import { subscribeSiteConfigUpdates } from "@/store/site-config-store";
import { useAuthStore } from "@/store/auth-store";
import { tokenManager } from "@/lib/api/client";
import { HeroUIProviderWrapper } from "./heroui-provider";
import { QueryProvider } from "./query-provider";
import { GlobalLoading } from "@/components/common/GlobalLoading";
import { DefaultThemeSync } from "./DefaultThemeSync";
import { SiteThemeColorsSync } from "./SiteThemeColorsSync";
import { ReducedMotionSync } from "./ReducedMotionSync";
import { VisitStatisticsTracker } from "./visit-statistics-tracker";
import type { SiteConfigData } from "@/types/site-config";

interface ProvidersProps {
  children: ReactNode;
  /** 服务端已读取的站点配置，用于首屏直接渲染并避免水合后二次拉取造成布局抖动 */
  initialSiteConfig?: SiteConfigData | null;
}

function normalizeInitialSiteConfig(config: SiteConfigData | null | undefined): SiteConfigData | null {
  if (!config || typeof config !== "object") {
    return null;
  }
  const normalized = { ...(config as Record<string, unknown>) };
  delete normalized._config_version;
  if (typeof normalized.API_URL === "string" && normalized.API_URL && !normalized.API_URL.endsWith("/")) {
    normalized.API_URL = `${normalized.API_URL}/`;
  }
  return normalized as SiteConfigData;
}

const SSR_CRITICAL_SETTING_KEYS = new Set([
  "APP_NAME",
  "SUB_TITLE",
  "SITE_URL",
  "SITE_KEYWORDS",
  "SITE_DESCRIPTION",
  "FRONT_DESK_SITE_OWNER_NAME",
  "ICON_URL",
  "LOGO_URL",
  "LOGO_URL_192x192",
  "CUSTOM_HEADER_HTML",
  "CUSTOM_FOOTER_HTML",
  "CUSTOM_CSS",
  "CUSTOM_JS",
]);

/**
 * Auth Token 初始化器
 * 将 Zustand authStore 与 API Client 的 TokenManager 集成
 */
function AuthTokenInitializer({ children }: { children: ReactNode }) {
  const accessToken = useAuthStore(state => state.accessToken);
  const refreshToken = useAuthStore(state => state.refreshToken);
  const updateAccessToken = useAuthStore(state => state.updateAccessToken);
  const logout = useAuthStore(state => state.logout);
  const hasHydrated = useAuthStore(state => state._hasHydrated);

  useEffect(() => {
    // 等待 Zustand 水合完成后再初始化
    if (!hasHydrated) return;

    // 设置 token getter - 从 Zustand store 获取
    tokenManager.setTokenGetter(() => accessToken);
    tokenManager.setRefreshTokenGetter(() => refreshToken);

    // 设置 token clearer - 调用 Zustand logout
    tokenManager.setTokenClearer(() => logout());

    // 设置 token updater - 刷新 token 后更新 Zustand
    tokenManager.setTokenUpdater((token, expires) => updateAccessToken(token, expires));
  }, [hasHydrated, accessToken, refreshToken, updateAccessToken, logout]);

  // 监听 401 未授权事件
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
      // 可以在这里显示登录弹窗或跳转到登录页
      console.warn("[Auth] 登录已过期，请重新登录");
    };

    window.addEventListener("auth:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("auth:unauthorized", handleUnauthorized);
    };
  }, [logout]);

  return <>{children}</>;
}

/**
 * 站点配置加载器
 */
function SiteConfigLoader({ children }: { children: ReactNode }) {
  const fetchSiteConfig = useSiteConfigStore(state => state.fetchSiteConfig);

  useEffect(() => {
    fetchSiteConfig();
  }, [fetchSiteConfig]);

  return <>{children}</>;
}

function SiteConfigSyncListener() {
  useEffect(() => {
    return subscribeSiteConfigUpdates(async ({ updatedKeys }) => {
      const shouldReload =
        !updatedKeys?.length || updatedKeys.some(key => SSR_CRITICAL_SETTING_KEYS.has(key));

      if (shouldReload) {
        window.location.reload();
        return;
      }

      await useSiteConfigStore.getState().forceRefreshFromServer();
    });
  }, []);

  return null;
}

export function Providers({ children, initialSiteConfig }: ProvidersProps) {
  const initialConfig = normalizeInitialSiteConfig(initialSiteConfig);
  const hasAppliedInitialConfig = useRef(false);

  // 首屏（SSR 与水合首次渲染）直接写入服务端配置，保证两端渲染一致
  if (!hasAppliedInitialConfig.current && initialConfig) {
    hasAppliedInitialConfig.current = true;
    useSiteConfigStore.setState({
      siteConfig: initialConfig,
      isLoaded: true,
      loading: false,
      error: null,
    });
  }

  return (
    <QueryProvider>
      <NextThemesProvider attribute="class" defaultTheme="system" enableSystem={true} disableTransitionOnChange={false}>
        <HeroUIProviderWrapper>
          <AuthTokenInitializer>
            <SiteConfigLoader>
              <SiteConfigSyncListener />
              <DefaultThemeSync />
              <SiteThemeColorsSync />
              <ReducedMotionSync />
              <GlobalLoading />
              <VisitStatisticsTracker />
              {children}
            </SiteConfigLoader>
          </AuthTokenInitializer>
        </HeroUIProviderWrapper>
      </NextThemesProvider>
    </QueryProvider>
  );
}
