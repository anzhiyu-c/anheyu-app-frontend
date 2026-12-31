import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteConfigProvider } from "@/providers/site-config-provider";
import type { SiteConfigData } from "@/types/site-config";
import { CustomSidebarBlocks } from "./CustomSidebarBlocks";

const config: SiteConfigData = {
  CUSTOM_SIDEBAR: [
    {
      title: "自定义挂件",
      content:
        '<div class="widget-root"></div><script>document.body.dataset.customSidebarRuns = String((Number(document.body.dataset.customSidebarRuns) || 0) + 1);</script>',
      showInPost: true,
    },
  ],
};

function renderBlocks() {
  return (
    <SiteConfigProvider initialSiteConfig={config}>
      <CustomSidebarBlocks />
    </SiteConfigProvider>
  );
}

function scriptRuns(): number {
  return Number(document.body.dataset.customSidebarRuns || "0");
}

describe("CustomSidebarBlocks script initialization", () => {
  let roots: Root[] = [];
  let containers: HTMLDivElement[] = [];

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    delete document.body.dataset.customSidebarRuns;
  });

  afterEach(async () => {
    await act(async () => {
      roots.forEach(root => root.unmount());
    });
    roots = [];
    containers.forEach(container => container.remove());
    containers = [];
  });

  it("直接打开页面时首屏脚本执行一次，水合接管后不再重复执行", async () => {
    const container = document.createElement("div");
    containers.push(container);
    document.body.appendChild(container);

    const markup = renderToString(renderBlocks());
    container.appendChild(document.createRange().createContextualFragment(markup));

    // 模拟浏览器解析首屏 HTML 时执行内联脚本。
    const initialScripts = Array.from(container.querySelectorAll("script"));
    expect(initialScripts.length).toBe(1);
    initialScripts.forEach(script => {
      window.eval(script.textContent ?? "");
    });
    expect(scriptRuns()).toBe(1);

    const recoverableErrors: unknown[] = [];
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    await act(async () => {
      const root = hydrateRoot(container, renderBlocks(), {
        onRecoverableError: error => recoverableErrors.push(error),
      });
      roots.push(root);
      await Promise.resolve();
    });

    expect(scriptRuns()).toBe(1);
    expect(recoverableErrors).toEqual([]);
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it("站内跳转进入页面时脚本初始化一次，再次进入仍只初始化一次", async () => {
    const container = document.createElement("div");
    containers.push(container);
    document.body.appendChild(container);

    await act(async () => {
      const root = createRoot(container);
      roots.push(root);
      root.render(<div>其他页面</div>);
    });
    expect(scriptRuns()).toBe(0);

    await act(async () => {
      roots[0].render(renderBlocks());
      await Promise.resolve();
    });
    expect(scriptRuns()).toBe(1);

    await act(async () => {
      roots[0].render(<div>其他页面</div>);
    });

    await act(async () => {
      roots[0].render(renderBlocks());
      await Promise.resolve();
    });
    expect(scriptRuns()).toBe(2);
  });
});
