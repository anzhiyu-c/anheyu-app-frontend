import { QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { latestCommentsQueryOptions } from "@/hooks/queries/use-comments";
import { articleApi } from "@/lib/api/article";
import { commentApi } from "@/lib/api/comment";
import { createQueryClient } from "@/lib/query-client";
import { SiteConfigProvider } from "@/providers/site-config-provider";
import { ConsoleCards } from "./ConsoleCards";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode } & Record<string, unknown>) => {
    delete props.prefetch;
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/components/ui/iconify-icon", () => ({
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock("@/lib/api/article", () => ({
  articleApi: {
    getTagList: vi.fn(async () => []),
    getArchiveList: vi.fn(async () => []),
  },
}));

vi.mock("@/lib/api/comment", () => ({
  commentApi: {
    getLatestComments: vi.fn(),
  },
}));

function makeComment(id: string, nickname: string, content: string) {
  return {
    id,
    created_at: "2026-01-01T00:00:00Z",
    nickname,
    email_md5: "00000000000000000000000000000000",
    content_html: `<p>${content}</p>`,
    is_admin_comment: false,
    is_anonymous: false,
    target_path: "/posts/demo",
    target_title: "示例文章",
    like_count: 0,
    total_children: 0,
  };
}

function commentResponse(comment: ReturnType<typeof makeComment>) {
  return { list: [comment], total: 1, page: 1, pageSize: 6 };
}

function renderCards(queryClient: ReturnType<typeof createQueryClient>, isOpen: boolean) {
  return (
    <QueryClientProvider client={queryClient}>
      <SiteConfigProvider initialSiteConfig={{}}>
        <ConsoleCards isOpen={isOpen} onClose={vi.fn()} />
      </SiteConfigProvider>
    </QueryClientProvider>
  );
}

describe("ConsoleCards latest comments query", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(articleApi.getTagList).mockResolvedValue([]);
    vi.mocked(articleApi.getArchiveList).mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it("关闭超过缓存有效期后重新打开会刷新最近评论", async () => {
    const latestComments = vi
      .mocked(commentApi.getLatestComments)
      .mockResolvedValueOnce(commentResponse(makeComment("1", "第一次访客", "第一次评论")))
      .mockResolvedValueOnce(commentResponse(makeComment("2", "第二次访客", "第二次评论")));
    const queryClient = createQueryClient();
    const { rerender } = render(renderCards(queryClient, true));

    expect(await screen.findByText("第一次评论")).toBeInTheDocument();
    expect(latestComments).toHaveBeenCalledTimes(1);

    rerender(renderCards(queryClient, false));

    const queryKey = latestCommentsQueryOptions({ page: 1, pageSize: 6 }).queryKey;
    act(() => {
      queryClient.setQueryData(queryKey, data => data, {
        updatedAt: Date.now() - 3 * 60 * 1000,
      });
    });

    expect(latestComments).toHaveBeenCalledTimes(1);

    rerender(renderCards(queryClient, true));

    expect(await screen.findByText("第二次评论")).toBeInTheDocument();
    expect(latestComments).toHaveBeenCalledTimes(2);
  });
});
