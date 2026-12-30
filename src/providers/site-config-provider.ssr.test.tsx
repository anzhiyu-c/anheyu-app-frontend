// @vitest-environment node

import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { useSiteConfigStore } from "@/store/site-config-store";
import { SiteConfigProvider } from "./site-config-provider";

function SiteConfigProbe() {
  const appName = useSiteConfigStore(state => state.siteConfig.APP_NAME ?? "");
  const title = useSiteConfigStore(state => state.getTitle());
  const isLoaded = useSiteConfigStore(state => state.isLoaded);

  return (
    <span data-title={title} data-loaded={String(isLoaded)}>
      {appName}
    </span>
  );
}

function renderWithConfig(config: Parameters<typeof SiteConfigProvider>[0]["initialSiteConfig"]) {
  return renderToString(
    <SiteConfigProvider initialSiteConfig={config}>
      <SiteConfigProbe />
    </SiteConfigProvider>
  );
}

describe("SiteConfigProvider SSR snapshots", () => {
  it("连续两次请求使用各自初始配置且不污染默认 store", () => {
    const first = renderWithConfig({ APP_NAME: "第一次站点" });
    const second = renderWithConfig({ APP_NAME: "第二次站点" });

    expect(first).toContain('data-title="第一次站点"');
    expect(first).toContain(">第一次站点</span>");
    expect(second).toContain('data-title="第二次站点"');
    expect(second).toContain(">第二次站点</span>");
    expect(second).not.toContain("第一次站点");

    expect(useSiteConfigStore.getState().siteConfig).toEqual({});
    expect(useSiteConfigStore.getState().isLoaded).toBe(false);
    expect(useSiteConfigStore.getState().getTitle()).toBe("AnHeYu");
  });

  it("第二次配置为空时不会沿用上一次请求的站点配置", () => {
    const first = renderWithConfig({ APP_NAME: "上一次站点" });
    expect(first).toContain("上一次站点");

    const withoutConfig = renderWithConfig(null);
    expect(withoutConfig).toContain('data-title="AnHeYu"');
    expect(withoutConfig).toContain('data-loaded="false"');
    expect(withoutConfig).not.toContain("上一次站点");

    const emptyConfig = renderWithConfig({});
    expect(emptyConfig).toContain('data-title="AnHeYu"');
    expect(emptyConfig).toContain('data-loaded="true"');
    expect(emptyConfig).not.toContain("上一次站点");
  });
});
