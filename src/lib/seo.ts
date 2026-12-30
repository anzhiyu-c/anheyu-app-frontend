import { cache } from "react";
import type { Metadata } from "next";
import { buildArticleSeoKeywords } from "@/lib/article-seo-keywords";
import type { SiteConfigData } from "@/types/site-config";

const DEFAULT_SITE_NAME = "AnHeYu";
const DEFAULT_SITE_DESCRIPTION = "生活明朗，万物可爱";
const DEFAULT_ICON_URL = "/favicon.ico";
const DEFAULT_LOGO_URL = "/static/img/logo-192x192.png";
const DEV_SITE_URL = "http://localhost:3000";
const FAVICON_CACHE_PARAM = "v";
const URL_PARSE_BASE = "https://anheyu.local";

export interface SeoSiteInfo {
  siteName: string;
  description: string;
  siteUrl?: string;
  iconUrl: string;
  logoUrl: string;
  keywords?: string[];
}

export interface BuildPageMetadataOptions {
  title: string;
  description?: string;
  path: string;
  includeCanonical?: boolean;
  type?: "website" | "article" | "profile";
  image?: string;
  keywords?: Metadata["keywords"];
  noindex?: boolean;
  absoluteTitle?: boolean;
  publishedTime?: string;
  modifiedTime?: string;
  authors?: string[];
  siteConfig?: SiteConfigData | null;
}

function ensureProtocol(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function stripTrailingSlash(url: string): string {
  return url.endsWith("/") ? url.slice(0, -1) : url;
}

export function normalizeSiteUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined;
  const value = rawUrl.trim();
  if (!value) return undefined;

  try {
    const normalized = new URL(ensureProtocol(value));
    return stripTrailingSlash(normalized.toString());
  } catch {
    return undefined;
  }
}

export function normalizePath(path: string): string {
  const value = path.trim();
  if (!value) return "/";

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      const pathname = parsed.pathname || "/";
      return pathname === "/" ? "/" : pathname.replace(/\/$/, "");
    } catch {
      return "/";
    }
  }

  const withLeadingSlash = value.startsWith("/") ? value : `/${value}`;
  if (withLeadingSlash === "/") return withLeadingSlash;
  return withLeadingSlash.replace(/\/$/, "");
}

function stripLegacyFaviconImageStyleSuffix(pathname: string): string {
  return pathname.replace(/\/ArticleImage$/i, "");
}

function getFaviconVersion(pathname: string): string | undefined {
  const filename = pathname.split("/").pop() || "";
  const match = filename.match(/^(.+?)\.(png|svg|ico|jpe?g|webp|gif)$/i);
  return match?.[1] || undefined;
}

function normalizeFaviconUrl(rawUrl?: string): string {
  const value = rawUrl?.trim();
  if (!value) return DEFAULT_ICON_URL;
  if (value === DEFAULT_ICON_URL || /^(data|blob):/i.test(value)) return value;

  try {
    const isAbsolute = /^https?:\/\//i.test(value);
    const parsed = new URL(value, isAbsolute ? undefined : URL_PARSE_BASE);
    parsed.pathname = stripLegacyFaviconImageStyleSuffix(parsed.pathname);

    const version = getFaviconVersion(parsed.pathname);
    if (version && !parsed.searchParams.has(FAVICON_CACHE_PARAM)) {
      parsed.searchParams.set(FAVICON_CACHE_PARAM, version);
    }

    return isAbsolute ? parsed.toString() : `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return value.replace(/\/ArticleImage(?=([?#]|$))/i, "");
  }
}

export function getFaviconContentType(iconUrl: string): string {
  try {
    const parsed = new URL(iconUrl, URL_PARSE_BASE);
    const pathname = parsed.pathname.toLowerCase();
    if (pathname.endsWith(".svg")) return "image/svg+xml";
    if (pathname.endsWith(".ico")) return "image/x-icon";
  } catch {
    const pathOnly = iconUrl.split(/[?#]/)[0].toLowerCase();
    if (pathOnly.endsWith(".svg")) return "image/svg+xml";
    if (pathOnly.endsWith(".ico")) return "image/x-icon";
  }
  return "image/png";
}

export function getSeoBackendUrl(): string {
  return process.env.API_URL || process.env.BACKEND_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8091";
}

/**
 * 获取站点配置（SEO / 根布局使用）。
 *
 * 使用 React cache 做单次请求级去重：同一 SSR 请求内 generateMetadata、
 * RootLayout、页面组件等多处调用会共享同一次后端请求，但不会跨请求缓存，
 * 保证后台修改配置后下一次请求立即生效。
 */
export const fetchSiteConfigForSeo = cache(async (): Promise<SiteConfigData | null> => {
  try {
    const response = await fetch(`${getSeoBackendUrl()}/api/public/site-config`, {
      cache: "no-store",
    });

    if (!response.ok) {
      return null;
    }

    const result = await response.json();
    return (result?.data || result) as SiteConfigData;
  } catch {
    return null;
  }
});

export function resolveSeoSiteInfo(siteConfig?: SiteConfigData | null): SeoSiteInfo {
  const siteName = siteConfig?.APP_NAME || DEFAULT_SITE_NAME;
  const description = siteConfig?.SITE_DESCRIPTION || siteConfig?.SUB_TITLE || DEFAULT_SITE_DESCRIPTION;
  const siteUrl = normalizeSiteUrl(siteConfig?.SITE_URL || process.env.NEXT_PUBLIC_SITE_URL);

  return {
    siteName,
    description,
    siteUrl,
    iconUrl: normalizeFaviconUrl(siteConfig?.ICON_URL),
    logoUrl: siteConfig?.LOGO_URL || siteConfig?.LOGO_URL_192x192 || DEFAULT_LOGO_URL,
    keywords: buildArticleSeoKeywords(siteConfig?.SITE_KEYWORDS),
  };
}

export function resolveMetadataBase(siteUrl?: string): URL | undefined {
  const normalized = normalizeSiteUrl(siteUrl);
  if (normalized) {
    return new URL(normalized);
  }

  if (process.env.NODE_ENV === "development") {
    return new URL(DEV_SITE_URL);
  }

  return undefined;
}

export function createRobotsMetadata(index = true): NonNullable<Metadata["robots"]> {
  if (index) {
    return {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        noimageindex: false,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    };
  }

  return {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      "max-image-preview": "none",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  };
}

/** 文章数据，用于生成 Article/BlogPosting JSON-LD */
export interface ArticleJsonLdInput {
  title: string;
  summaries?: string[] | null;
  cover_url?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  copyright_author?: string | null;
}

/**
 * 生成文章页 JSON-LD（schema.org BlogPosting），用于搜索引擎富摘要
 */
export function buildArticleJsonLd(
  article: ArticleJsonLdInput,
  siteUrl: string,
  articlePath: string,
  siteName?: string
): Record<string, unknown> {
  const base = normalizeSiteUrl(siteUrl) || siteUrl;
  const url = `${base.replace(/\/$/, "")}${articlePath.startsWith("/") ? articlePath : `/${articlePath}`}`;
  const description =
    (Array.isArray(article.summaries) && article.summaries[0]) || article.title || "";
  const image = article.cover_url
    ? article.cover_url.startsWith("http")
      ? article.cover_url
      : `${base.replace(/\/$/, "")}${article.cover_url.startsWith("/") ? article.cover_url : `/${article.cover_url}`}`
    : undefined;
  const resolvedSiteName = siteName || DEFAULT_SITE_NAME;
  const authorName = article.copyright_author || resolvedSiteName;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description,
    ...(image ? { image: [image] } : {}),
    datePublished: article.created_at || undefined,
    dateModified: article.updated_at || article.created_at || undefined,
    author: {
      "@type": "Person",
      name: authorName,
    },
    publisher: {
      "@type": "Organization",
      name: resolvedSiteName,
      logo: {
        "@type": "ImageObject",
        url: `${base.replace(/\/$/, "")}/static/img/logo-192x192.png`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
    url,
  };
}

/**
 * 生成站点 JSON-LD（schema.org WebSite），可选放在根 layout
 */
export function buildWebSiteJsonLd(
  siteName: string,
  siteUrl: string,
  description?: string
): Record<string, unknown> {
  const base = normalizeSiteUrl(siteUrl) || siteUrl;
  const url = base.replace(/\/$/, "");

  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    description: description || "",
    url,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${url}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export async function buildPageMetadata(options: BuildPageMetadataOptions): Promise<Metadata> {
  const siteConfig = options.siteConfig ?? (await fetchSiteConfigForSeo());
  const site = resolveSeoSiteInfo(siteConfig);
  const canonicalPath = normalizePath(options.path);
  const description = options.description || site.description;
  const image = options.image || site.logoUrl;
  const keywords = options.keywords ?? site.keywords;
  const noindex = Boolean(options.noindex);
  const shouldEmitCanonical = options.includeCanonical ?? !noindex;
  const ogTitle = options.absoluteTitle ? options.title : `${options.title} | ${site.siteName}`;

  return {
    title: options.absoluteTitle ? { absolute: options.title } : options.title,
    description,
    ...(keywords ? { keywords } : {}),
    ...(shouldEmitCanonical
      ? {
          alternates: {
            canonical: canonicalPath,
          },
        }
      : {}),
    robots: createRobotsMetadata(!noindex),
    openGraph: {
      type: options.type || "website",
      locale: "zh_CN",
      siteName: site.siteName,
      title: ogTitle,
      description,
      url: canonicalPath,
      images: image ? [image] : undefined,
      ...(options.type === "article"
        ? {
            publishedTime: options.publishedTime,
            modifiedTime: options.modifiedTime,
            authors: options.authors,
          }
        : {}),
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: ogTitle,
      description,
      images: image ? [image] : undefined,
    },
  };
}
