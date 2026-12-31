"use client";

import type { ComponentProps } from "react";
import * as IconifyModule from "@iconify/react";
import offlineCollections from "@/lib/iconify-offline-data.json";

const IconifyIcon = IconifyModule.Icon;

let offlineRegistered = false;

/**
 * 注册构建期生成的离线图标子集。
 * 常用图标全部从本地数据同步渲染，无需再请求 api.iconify.design；
 * 仅当后台配置里出现子集之外的图标时才回退到 Iconify API（或站内代理）。
 */
function registerOfflineIcons() {
  if (offlineRegistered) {
    return;
  }
  try {
    // 测试可能只 mock 了 Icon 导出，缺少 addCollection 时静默跳过
    const addCollection = (IconifyModule as Record<string, unknown>).addCollection as
      | ((data: unknown) => boolean)
      | undefined;
    if (typeof addCollection !== "function") {
      return;
    }
    offlineRegistered = true;
    for (const collection of offlineCollections) {
      addCollection(collection);
    }
  } catch {
    // ignore: partial mock in unit tests
  }
}

registerOfflineIcons();

/**
 * 未包含在离线子集中的图标（后台手动填写的新图标）走站内代理 `/iconify-api/`，
 * 由服务端缓存并转发上游；代理异常时再回退直连 Iconify 官方 API。
 */
function configureRuntimeAPIFallback() {
  try {
    const addAPIProvider = (IconifyModule as Record<string, unknown>).addAPIProvider as
      | ((provider: string, config: { resources: string[]; rotate?: number; timeout?: number }) => boolean)
      | undefined;
    if (typeof addAPIProvider === "function") {
      addAPIProvider("", {
        resources: ["/iconify-api", "https://api.iconify.design"],
        rotate: 6000,
        timeout: 8000,
      });
    }
  } catch {
    // ignore: partial mock in unit tests
  }
}

configureRuntimeAPIFallback();

export type IconProps = ComponentProps<typeof IconifyIcon>;

/**
 * 统一图标组件：默认开启 SSR，避免首屏图标在客户端挂载后才出现导致布局偏移。
 */
export function Icon(props: IconProps) {
  return <IconifyIcon {...props} ssr={props.ssr ?? true} />;
}
