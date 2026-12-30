/**
 * 站点配置状态管理
 * 参考 anheyu-app 实现，使用 localStorage 缓存配置
 */

import { createContext, useContext } from "react";
import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { siteConfigApi as siteConfigService } from "@/lib/api/site-config";
import type { SiteConfigData } from "@/types/site-config";

// 重新导出类型
export type { SiteConfigData } from "@/types/site-config";

// 缓存相关常量
const CACHE_KEY = "site_config_cache";
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 小时
const SITE_CONFIG_SYNC_KEY = "anheyu_site_config_sync";
const SITE_CONFIG_SYNC_CHANNEL = "anheyu-site-config";

// 缓存数据结构
interface CachedData {
  config: SiteConfigData;
  timestamp: number;
  configVersion?: number;
}

export interface SiteConfigSyncPayload {
  version: number;
  updatedKeys?: string[];
}

interface UserPanelPublicConfig {
  show_user_center?: unknown;
  show_notifications?: unknown;
  show_publish_article?: unknown;
  show_admin_dashboard?: unknown;
}

interface SiteConfigState {
  // 状态
  siteConfig: SiteConfigData;
  isLoaded: boolean;
  loading: boolean;
  error: string | null;

  // Getters
  getSiteConfig: () => SiteConfigData;
  getTitle: () => string;
  getLogo: () => string;
  getHorizontalLogo: (isDark: boolean) => string | null;
  getSiteUrl: () => string | null;
  getApiUrl: () => string | null;
  enableRegistration: () => boolean;
  isRightMenuDisabled: () => boolean;
  userPanelConfig: () => {
    showUserCenter: boolean;
    showNotifications: boolean;
    showPublishArticle: boolean;
    showAdminDashboard: boolean;
  };

  // Actions
  fetchSiteConfig: () => Promise<void>;
  clearCache: () => void;
  forceRefreshFromServer: () => Promise<void>;
}

export type SiteConfigStoreApi = StoreApi<SiteConfigState>;

export function normalizeSiteConfig(config: SiteConfigData | null | undefined): SiteConfigData | null {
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

function readCachedSiteConfig(): CachedData | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const cachedData = localStorage.getItem(CACHE_KEY);
    if (!cachedData) {
      return null;
    }

    const parsed: CachedData = JSON.parse(cachedData);
    if (Date.now() - parsed.timestamp >= CACHE_TTL) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }

    return parsed;
  } catch (error) {
    console.error("[SiteConfig] 解析缓存数据失败:", error);
    localStorage.removeItem(CACHE_KEY);
    return null;
  }
}

function writeCachedSiteConfig(config: SiteConfigData, configVersion?: number) {
  if (typeof window === "undefined") {
    return;
  }

  const dataToCache: CachedData = {
    config,
    timestamp: Date.now(),
    configVersion,
  };
  localStorage.setItem(CACHE_KEY, JSON.stringify(dataToCache));
}

function createSyncChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  return new BroadcastChannel(SITE_CONFIG_SYNC_CHANNEL);
}

export function broadcastSiteConfigUpdate(updatedKeys: string[] = []) {
  if (typeof window === "undefined") {
    return;
  }

  const payload: SiteConfigSyncPayload = {
    version: Date.now(),
    updatedKeys,
  };
  const serialized = JSON.stringify(payload);
  localStorage.setItem(SITE_CONFIG_SYNC_KEY, serialized);
  createSyncChannel()?.postMessage(payload);
}

export function subscribeSiteConfigUpdates(callback: (payload: SiteConfigSyncPayload) => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key !== SITE_CONFIG_SYNC_KEY || !event.newValue) {
      return;
    }

    try {
      callback(JSON.parse(event.newValue) as SiteConfigSyncPayload);
    } catch {
      // ignore malformed payload
    }
  };

  const channel = createSyncChannel();
  const onMessage = (event: MessageEvent<SiteConfigSyncPayload>) => {
    if (event.data) {
      callback(event.data);
    }
  };

  window.addEventListener("storage", onStorage);
  channel?.addEventListener("message", onMessage);

  return () => {
    window.removeEventListener("storage", onStorage);
    channel?.removeEventListener("message", onMessage);
    channel?.close();
  };
}

function isSettingEnabled(value: unknown, defaultValue = true): boolean {
  if (value === undefined || value === null || value === "") {
    return defaultValue;
  }
  if (typeof value === "boolean") {
    return value;
  }
  return String(value).toLowerCase() === "true";
}

export function createSiteConfigStore(initialConfig?: SiteConfigData | null): SiteConfigStoreApi {
  const initialSiteConfig = normalizeSiteConfig(initialConfig);

  return createStore<SiteConfigState>((set, get) => ({
    // 初始状态：服务端传入的配置直接作为首屏快照，避免渲染阶段跨请求写全局状态
    siteConfig: initialSiteConfig ?? {},
    isLoaded: initialSiteConfig !== null,
    loading: false,
    error: null,

  // Getters
  getSiteConfig: () => get().siteConfig,

  getTitle: () => get().siteConfig.APP_NAME || "AnHeYu",

  getLogo: () => get().siteConfig.LOGO_URL_192x192 || "/logo.svg",

  /**
   * 获取横向 Logo（根据主题）
   */
  getHorizontalLogo: (isDark: boolean) => {
    const config = get().siteConfig;
    if (isDark) {
      return config.LOGO_HORIZONTAL_NIGHT || null;
    }
    return config.LOGO_HORIZONTAL_DAY || null;
  },

  getSiteUrl: () => {
    const siteUrl = get().siteConfig.SITE_URL;
    if (siteUrl) {
      return siteUrl.endsWith("/") ? siteUrl.slice(0, -1) : siteUrl;
    }
    return null;
  },

  getApiUrl: () => {
    const apiUrl = get().siteConfig.API_URL;
    if (apiUrl) {
      return apiUrl.endsWith("/") ? apiUrl : apiUrl + "/";
    }
    return null;
  },

  userPanelConfig: () => {
    const config = get().siteConfig;
    const userPanel = (config.userpanel ?? {}) as UserPanelPublicConfig;

    return {
      showUserCenter: isSettingEnabled(userPanel.show_user_center),
      showNotifications: isSettingEnabled(userPanel.show_notifications),
      showPublishArticle: isSettingEnabled(userPanel.show_publish_article),
      showAdminDashboard: isSettingEnabled(userPanel.show_admin_dashboard),
    };
  },

  isRightMenuDisabled: () => {
    return isSettingEnabled(get().siteConfig.DISABLE_RIGHT_MENU, false);
  },

  enableRegistration: () => {
    const value = get().siteConfig.ENABLE_REGISTRATION;
    return value === true || value === "true";
  },

  // 获取站点配置（stale-while-revalidate：先用缓存渲染，后台校验版本号）
  fetchSiteConfig: async () => {
    const state = get();

    if (state.isLoaded) {
      return;
    }

    set({ loading: true, error: null });

    try {
      const res = await siteConfigService.getSiteConfig();

      if (res.code === 200 && res.data) {
        const configData = res.data;

        // 提取并移除配置版本号（不属于业务配置）
        const configVersion = (configData as Record<string, unknown>)._config_version as number | undefined;
        delete (configData as Record<string, unknown>)._config_version;

        if (configData.API_URL && !configData.API_URL.endsWith("/")) {
          configData.API_URL += "/";
        }

        set({
          siteConfig: configData,
          isLoaded: true,
          loading: false,
          error: null,
        });

        // 缓存到 localStorage（含版本号）
        writeCachedSiteConfig(configData, configVersion);

        console.log("%c[SiteConfig] 从服务器加载站点配置", "color: #3b82f6; font-weight: bold;", configData);
      } else {
        throw new Error(res.message || "获取站点配置失败");
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "未知错误";
      console.error("[SiteConfig] 请求站点配置出错:", error);

      const cachedData = readCachedSiteConfig();
      if (cachedData) {
        set({
          siteConfig: cachedData.config,
          isLoaded: true,
          loading: false,
          error: null,
        });
        return;
      }

      set({
        loading: false,
        error: errorMessage,
        isLoaded: true,
      });
    }
  },

  // 清除缓存
  clearCache: () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem(CACHE_KEY);
    }
    set({ isLoaded: false });
    console.log("%c[SiteConfig] 配置缓存已清除", "color: #f59e0b; font-weight: bold;");
  },

    // 强制从服务器刷新
    forceRefreshFromServer: async () => {
      if (typeof window !== "undefined") {
        localStorage.removeItem(CACHE_KEY);
      }
      set({ isLoaded: false });
      await get().fetchSiteConfig();
    },
  }));
}

const defaultSiteConfigStore = createSiteConfigStore();

export const SiteConfigStoreContext = createContext<SiteConfigStoreApi | null>(null);

/**
 * 获取当前请求/页面树对应的站点配置 store。
 * 不在 SiteConfigProvider 内时回退到默认 store，兼容现有测试与独立渲染场景。
 */
export function useSiteConfigStoreApi(): SiteConfigStoreApi {
  return useContext(SiteConfigStoreContext) ?? defaultSiteConfigStore;
}

const selectWholeState = (state: SiteConfigState): SiteConfigState => state;

function useSiteConfigStoreImpl(): SiteConfigState;
function useSiteConfigStoreImpl<T>(selector: (state: SiteConfigState) => T): T;
function useSiteConfigStoreImpl<T>(selector?: (state: SiteConfigState) => T): SiteConfigState | T {
  const store = useSiteConfigStoreApi();
  const combinedSelector: (state: SiteConfigState) => SiteConfigState | T = selector ?? selectWholeState;
  return useStore(store, combinedSelector);
}

interface UseSiteConfigStore {
  (): SiteConfigState;
  <T>(selector: (state: SiteConfigState) => T): T;
  getState: SiteConfigStoreApi["getState"];
  setState: SiteConfigStoreApi["setState"];
  subscribe: SiteConfigStoreApi["subscribe"];
  getInitialState: SiteConfigStoreApi["getInitialState"];
}

export const useSiteConfigStore = Object.assign(useSiteConfigStoreImpl, {
  getState: defaultSiteConfigStore.getState,
  setState: defaultSiteConfigStore.setState,
  subscribe: defaultSiteConfigStore.subscribe,
  getInitialState: defaultSiteConfigStore.getInitialState,
}) as UseSiteConfigStore;
