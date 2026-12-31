"use client";

import { memo, useEffect, useRef, useMemo, useSyncExternalStore } from "react";
import { useSiteConfigStore } from "@/store/site-config-store";
import styles from "./CustomSidebarBlocks.module.css";

const subscribeNoop = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface CustomSidebarBlock {
  title: string;
  content: string;
  showInPost?: boolean;
}

interface CustomSidebarBlocksProps {
  /** 是否为文章页，文章页会根据 showInPost 过滤 */
  isPostPage?: boolean;
}

/**
 * 解析 CUSTOM_SIDEBAR 配置值为块数组
 * 兼容旧的字符串格式和新的数组格式
 */
function parseCustomBlocks(rawValue: unknown): CustomSidebarBlock[] {
  if (!rawValue) return [];

  // 已经是数组格式
  if (Array.isArray(rawValue)) {
    return rawValue.map((block: Record<string, unknown>) => ({
      title: (block.title as string) || "",
      content: (block.content as string) || "",
      showInPost: block.showInPost !== undefined ? Boolean(block.showInPost) : true,
    }));
  }

  // 字符串格式（JSON 数组字符串或旧的纯 HTML 字符串）
  if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (!trimmed || trimmed === "[]") return [];

    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map((block: Record<string, unknown>) => ({
          title: (block.title as string) || "",
          content: (block.content as string) || "",
          showInPost: block.showInPost !== undefined ? Boolean(block.showInPost) : true,
        }));
      }
    } catch {
      // 解析失败，视为旧的纯 HTML 格式，包装为单个块
      return [{ title: "", content: trimmed, showInPost: true }];
    }
  }

  return [];
}

/**
 * 自定义侧边栏块组件
 * 从 siteConfig.CUSTOM_SIDEBAR 读取配置，渲染自定义 HTML 块
 * 参考 anheyu-app Sticky.vue 实现
 */
export const CustomSidebarBlocks = memo(function CustomSidebarBlocks({ isPostPage = false }: CustomSidebarBlocksProps) {
  const siteConfig = useSiteConfigStore(state => state.siteConfig);
  const containerRefs = useRef<(HTMLDivElement | null)[]>([]);
  // React 水合首帧使用服务端快照 false，水合完成后切换为 true；
  // 客户端导航新挂载的实例首帧即返回 true。
  const hasHydrated = useSyncExternalStore(subscribeNoop, getClientSnapshot, getServerSnapshot);
  const hydratedFromServerRef = useRef(!hasHydrated);
  const handledContainersRef = useRef<WeakMap<HTMLDivElement, string>>(new WeakMap());

  const blocks = useMemo(() => {
    const allBlocks = parseCustomBlocks(siteConfig?.CUSTOM_SIDEBAR);
    if (isPostPage) {
      return allBlocks.filter(block => block.showInPost !== false);
    }
    return allBlocks;
  }, [siteConfig?.CUSTOM_SIDEBAR, isPostPage]);

  // 首屏 SSR 输出的 <script> 已由浏览器解析执行；水合时只登记不重跑。
  // 客户端导航新挂载或配置变化产生的脚本，再由这里插入执行一次。
  useEffect(() => {
    const isInitialHydration = hydratedFromServerRef.current;
    hydratedFromServerRef.current = false;
    if (blocks.length === 0) return;

    const handledContainers = handledContainersRef.current;
    blocks.forEach((block, index) => {
      const container = containerRefs.current[index];
      if (!container) return;
      if (handledContainers.get(container) === block.content) return;
      handledContainers.set(container, block.content);
      if (isInitialHydration) return;

      const scripts = container.querySelectorAll("script");
      scripts.forEach(oldScript => {
        const newScript = document.createElement("script");
        // 复制所有属性
        Array.from(oldScript.attributes).forEach(attr => {
          newScript.setAttribute(attr.name, attr.value);
        });
        newScript.textContent = oldScript.textContent;
        oldScript.parentNode?.replaceChild(newScript, oldScript);
      });
    });
  }, [blocks]);

  if (blocks.length === 0) return null;

  return (
    <>
      {blocks.map((block, index) => (
        <div key={index} className={styles.customBlock}>
          {block.title && <div className={styles.customBlockTitle}>{block.title}</div>}
          <div
            ref={el => {
              containerRefs.current[index] = el;
            }}
            className={styles.customBlockContent}
            dangerouslySetInnerHTML={{ __html: block.content }}
          />
        </div>
      ))}
    </>
  );
});

CustomSidebarBlocks.displayName = "CustomSidebarBlocks";
