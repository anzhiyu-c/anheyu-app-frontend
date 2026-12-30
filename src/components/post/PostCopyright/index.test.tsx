import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { authApi } from "@/lib/api/auth";
import { apiClient } from "@/lib/api/client";
import { useSiteConfigStore } from "@/store/site-config-store";
import type { Article } from "@/types/article";
import { PostCopyright } from "./index";

vi.mock("@iconify/react", () => ({ Icon: () => null }));
vi.mock("@/lib/api/client", () => ({ apiClient: { post: vi.fn() } }));
vi.mock("@/lib/api/auth", () => ({
  authApi: { getCaptchaConfig: vi.fn(), generateImageCaptcha: vi.fn() },
}));

const email = "reader@example.com";
const endpoint = "/api/public/subscribe/code";

async function openSubscription() {
  render(<PostCopyright article={{ title: "测试文章" } as Article} />);
  await act(async () => {
    fireEvent.click(screen.getByText("订阅"));
  });
  fireEvent.change(screen.getByPlaceholderText("请输入您的邮箱"), { target: { value: email } });
}

async function sendCode() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "发送验证码" }));
  });
}

describe("文章订阅验证码", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("alert", vi.fn());
    useSiteConfigStore.setState({ siteConfig: { post: { subscribe: { enable: true } } } });
    vi.mocked(apiClient.post).mockResolvedValue({ code: 200, data: null, message: "" });
  });

  afterEach(() => {
    cleanup();
    useSiteConfigStore.setState(useSiteConfigStore.getInitialState());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.resetAllMocks();
  });

  it("未开启人机验证时只提交邮箱", async () => {
    vi.mocked(authApi.getCaptchaConfig).mockResolvedValue({ code: 200, data: { provider: "none" }, message: "" });
    await openSubscription();
    await sendCode();
    expect(apiClient.post).toHaveBeenCalledWith(endpoint, { email });
  });

  it("未填写图形码时不发送，倒计时结束后使用新图形码重发", async () => {
    vi.mocked(authApi.getCaptchaConfig).mockResolvedValue({ code: 200, data: { provider: "image" }, message: "" });
    let issued = 0;
    vi.mocked(authApi.generateImageCaptcha).mockImplementation(async () => ({
      code: 200,
      data: { captcha_id: String(++issued), image_base64: "data:," },
      message: "",
    }));
    await openSubscription();
    await sendCode();
    expect(apiClient.post).not.toHaveBeenCalled();

    const answer = screen.getByPlaceholderText("请输入验证码");
    fireEvent.change(answer, { target: { value: "123456" } });
    await sendCode();
    expect(apiClient.post).toHaveBeenCalledWith(endpoint, {
      email,
      image_captcha_id: "1",
      image_captcha_answer: "123456",
    });
    expect(screen.getByRole("button", { name: "60s" })).toBeDisabled();
    expect(answer).toHaveValue("");

    for (let i = 0; i < 60; i++) {
      await act(async () => vi.advanceTimersByTimeAsync(1000));
    }
    fireEvent.change(answer, { target: { value: "654321" } });
    await sendCode();
    expect(apiClient.post).toHaveBeenNthCalledWith(2, endpoint, {
      email,
      image_captcha_id: "2",
      image_captcha_answer: "654321",
    });
  });
});
