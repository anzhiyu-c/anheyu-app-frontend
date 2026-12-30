/*
 * @Description:
 * @Author: 安知鱼
 * @Date: 2026-02-02 16:53:35
 * @LastEditTime: 2026-02-07 11:38:41
 * @LastEditors: 安知鱼
 */
/**
 * 日期格式化工具函数
 * 统一的日期处理模块
 *
 * 注意：站点统一使用 Asia/Shanghai 作为展示时区，所有日期格式化固定按东八区计算。
 * 预期行为：海外时区访客看到的日期与时间也按东八区展示，与站点后台/内容时间保持一致；
 * 这样可避免服务端渲染与客户端本地时区不一致导致水合文本不匹配。
 */

const SITE_TIME_ZONE = "Asia/Shanghai";

const datePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SITE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dateTimePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SITE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function pickPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  return parts.find(part => part.type === type)?.value ?? "";
}

/**
 * 格式化日期为 YYYY-MM-DD 格式
 * @param dateString - 日期字符串
 * @returns 格式化后的日期字符串
 */
export function formatDate(dateString: string): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  const parts = datePartsFormatter.formatToParts(date);
  return `${pickPart(parts, "year")}-${pickPart(parts, "month")}-${pickPart(parts, "day")}`;
}

/**
 * 格式化日期为中文 locale 格式（如 "2024年1月15日"）
 * @param date - 日期字符串或 Date 对象
 * @returns 中文格式的日期字符串
 */
export function formatDateCN(date: string | Date): string {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("zh-CN", {
    timeZone: SITE_TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * 格式化日期为相对时间（如：3天前）
 * @param dateString - 日期字符串
 * @returns 相对时间字符串
 */
export function formatRelativeTime(dateString: string): string {
  if (!dateString) return "";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);

  if (seconds < 60) {
    return "刚刚";
  } else if (minutes < 60) {
    return `${minutes}分钟前`;
  } else if (hours < 24) {
    return `${hours}小时前`;
  } else if (days < 30) {
    return `${days}天前`;
  } else if (months < 12) {
    return `${months}个月前`;
  } else {
    return `${years}年前`;
  }
}

/**
 * 格式化日期时间为 { date: "YYYY-MM-DD", time: "HH:mm" }
 * @param dateStr - 日期字符串
 * @returns 拆分后的日期和时间
 */
export function formatDateTimeParts(dateStr: string): { date: string; time: string } {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return { date: "-", time: "" };
  const parts = dateTimePartsFormatter.formatToParts(d);
  const year = pickPart(parts, "year");
  const month = pickPart(parts, "month");
  const day = pickPart(parts, "day");
  const hours = pickPart(parts, "hour");
  const minutes = pickPart(parts, "minute");
  return { date: `${year}-${month}-${day}`, time: `${hours}:${minutes}` };
}

/**
 * 格式化日期时间为中文 locale 字符串（如 "2024/01/15 14:30"）
 * @param dateStr - 日期字符串
 * @returns 格式化后的日期时间字符串
 */
export function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  try {
    return d.toLocaleString("zh-CN", {
      timeZone: SITE_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
}
