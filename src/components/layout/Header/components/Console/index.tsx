"use client";

import { useEffect, useCallback, useState } from "react";
import { Icon } from "@/components/ui/iconify-icon";
import { Tooltip } from "@/components/ui";
import { cn } from "@/lib/utils";
import { addToast } from "@heroui/react";
import { useUiStore } from "@/store/ui-store";
import { useTheme } from "@/hooks/use-theme";

import styles from "./styles.module.css";
import { ConsoleCards } from "./ConsoleCards";

interface ConsoleProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Console({ isOpen, onClose }: ConsoleProps) {
  const { isDark, toggleTheme, mounted } = useTheme();
  const isShortcutsEnabled = useUiStore(state => state.isShortcutsEnabled);
  const toggleShortcuts = useUiStore(state => state.toggleShortcuts);
  const isCommentBarrageVisible = useUiStore(state => state.isCommentBarrageVisible);
  const toggleCommentBarrage = useUiStore(state => state.toggleCommentBarrage);

  const isDarkMode = mounted && isDark;

  // 切换主题
  const handleThemeToggle = useCallback(() => {
    if (!mounted) return;
    toggleTheme();
  }, [mounted, toggleTheme]);

  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) {
    setHasOpened(true);
  }

  // ESC 关闭
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // 处理空白区域点击关闭（用于所有可能有空白区域的容器）
  const handleBlankClick = useCallback(
    (e: React.MouseEvent) => {
      // 只有点击元素本身（空白区域）时才关闭，点击子元素不触发
      if (e.target === e.currentTarget && isOpen) {
        onClose();
      }
    },
    [isOpen, onClose]
  );

  return (
    <div className={cn(styles.console, isOpen && styles.show)}>
      {/* 背景遮罩 - 点击关闭控制台 */}
      <div className={styles.consoleMask} onClick={handleBlankClick} />
      <div className={styles.consoleContent} onClick={handleBlankClick}>
        {hasOpened && <ConsoleCards isOpen={isOpen} onClose={onClose} />}

        {/* 按钮组 */}
        <div className={styles.buttonGroup}>
          <Tooltip
            content="显示模式切换"
            placement="top"
            delay={300}
            closeDelay={0}
            classNames={{ content: "custom-tooltip-content" }}
          >
            <div className={cn(styles.consoleBtnItem, isDarkMode && styles.on)}>
              <button className={styles.darkmodeSwitch} aria-label="显示模式切换" onClick={handleThemeToggle}>
                <span className={cn(styles.themeIcon, styles.sunIcon, !isDarkMode && styles.active)}>
                  <Icon icon="solar:sun-bold" width={24} height={24} />
                </span>
                <span className={cn(styles.themeIcon, styles.moonIcon, isDarkMode && styles.active)}>
                  <Icon icon="solar:moon-bold" width={24} height={24} />
                </span>
              </button>
            </div>
          </Tooltip>

          <Tooltip
            content={isCommentBarrageVisible ? "关闭热评" : "显示热评"}
            placement="top"
            delay={300}
            closeDelay={0}
            classNames={{ content: "custom-tooltip-content" }}
          >
            <div className={cn(styles.consoleBtnItem, isCommentBarrageVisible && styles.on)}>
              <button
                type="button"
                className={styles.commentBarrage}
                aria-label="热评开关"
                aria-pressed={isCommentBarrageVisible}
                onClick={() => {
                  toggleCommentBarrage();
                  addToast({
                    title: isCommentBarrageVisible ? "热评弹幕已关闭" : "热评弹幕已开启",
                    color: isCommentBarrageVisible ? "default" : "success",
                    timeout: 2000,
                  });
                }}
              >
                <Icon icon="ri:chat-1-fill" width={24} height={24} />
              </button>
            </div>
          </Tooltip>

          <Tooltip
            content={isShortcutsEnabled ? "关闭快捷键" : "开启快捷键"}
            placement="top"
            delay={300}
            closeDelay={0}
            classNames={{ content: "custom-tooltip-content" }}
          >
            <div className={cn(styles.consoleBtnItem, isShortcutsEnabled && styles.on)}>
              <button
                className={styles.keyboardSwitch}
                aria-label="快捷键开关"
                onClick={() => {
                  const wasEnabled = isShortcutsEnabled;
                  toggleShortcuts();
                  addToast({
                    title: `快捷键功能已${wasEnabled ? "关闭" : "开启"}`,
                    color: wasEnabled ? "default" : "success",
                    timeout: 2000,
                  });
                }}
              >
                <Icon icon="solar:keyboard-bold" width={24} height={24} />
              </button>
            </div>
          </Tooltip>

          <Tooltip
            content="音乐胶囊开关"
            placement="top"
            delay={300}
            closeDelay={0}
            classNames={{ content: "custom-tooltip-content" }}
          >
            <div className={styles.consoleBtnItem}>
              <button
                className={styles.musicSwitch}
                aria-label="音乐胶囊开关"
                onClick={() => {
                  const store = useUiStore.getState();
                  store.toggleMusicPlayer();
                  addToast({
                    title: store.isMusicPlayerVisible ? "音乐胶囊已开启" : "音乐胶囊已关闭",
                    color: store.isMusicPlayerVisible ? "success" : "default",
                  });
                }}
              >
                <Icon icon="solar:music-note-3-bold" width={24} height={24} />
              </button>
            </div>
          </Tooltip>

          <Tooltip
            content="侧边栏开关"
            placement="top"
            delay={300}
            closeDelay={0}
            classNames={{ content: "custom-tooltip-content" }}
          >
            <div className={styles.consoleBtnItem}>
              <button className={styles.sidebarSwitch} aria-label="侧边栏开关">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="28" viewBox="0 0 24 24">
                  <g fill="currentColor">
                    <path d="M17 22h2a4 4 0 0 0 4-4V6a4 4 0 0 0-4-4h-2z" />
                    <path
                      fillRule="evenodd"
                      d="M15 2H5a4 4 0 0 0-4 4v12a4 4 0 0 0 4 4h10zm-6.707 8.707a1 1 0 0 1 1.414-1.414l2 2a1 1 0 0 1 0 1.414l-2 2a1 1 0 0 1-1.414-1.414L9.586 12z"
                      clipRule="evenodd"
                    />
                  </g>
                </svg>
              </button>
            </div>
          </Tooltip>
        </div>
      </div>

      {/* 遮罩 */}
      <div className={styles.consoleMask} onClick={onClose} />
    </div>
  );
}
