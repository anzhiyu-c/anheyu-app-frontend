"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Icon } from "@/components/ui/iconify-icon";
import { cn } from "@/lib/utils";
import { useSiteConfigStore } from "@/store/site-config-store";
import { useTags, useArchives, useLatestComments } from "@/hooks/queries";
import { sanitizeCommentHtml } from "@/components/post/Comment/comment-utils";
import type { Comment } from "@/lib/api/comment";
import styles from "./styles.module.css";

interface ConsoleCardsProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * 控制台内的评论 / 标签 / 归档卡片。
 * 仅在控制台首次打开后挂载，避免首屏为隐藏面板提前请求标签与归档接口。
 */
export function ConsoleCards({ isOpen, onClose }: ConsoleCardsProps) {
  const router = useRouter();
  const siteConfig = useSiteConfigStore(state => state.siteConfig);

  const { data: tags = [] } = useTags("count");
  const { data: archives = [] } = useArchives();
  const { data: commentsData } = useLatestComments({ page: 1, pageSize: 6 }, { enabled: isOpen });
  const latestComments = commentsData?.list || [];

  const commentInfoConfig = useMemo(() => {
    return {
      gravatar_url: siteConfig?.GRAVATAR_URL || "https://cravatar.cn/",
      default_gravatar_type: siteConfig?.DEFAULT_GRAVATAR_TYPE || "mp",
    };
  }, [siteConfig]);

  const handleBlankClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) {
        onClose();
      }
    },
    [onClose]
  );

  const goToArchive = useCallback(
    (year: string) => {
      const path = year === "全部文章" ? "/archives" : `/archives/${year}/`;
      router.push(path);
      onClose();
    },
    [router, onClose]
  );

  const goToArticle = useCallback(
    (comment: Comment) => {
      if (!comment?.target_path) return;
      router.push(`${comment.target_path}#comment-${comment.id}`);
      onClose();
    },
    [router, onClose]
  );

  const formatCommentDate = useCallback((dateString: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return `${date.getMonth() + 1}/${date.getDate()}`;
  }, []);

  const getAvatarUrl = useCallback(
    (emailMd5: string) => {
      const baseUrl = commentInfoConfig.gravatar_url.replace(/\/$/, "");
      return `${baseUrl}/avatar/${emailMd5}?s=140&d=${commentInfoConfig.default_gravatar_type}`;
    },
    [commentInfoConfig]
  );

  const archivesByYear = useMemo(() => {
    if (!archives || archives.length === 0) return [];
    const yearMap = new Map<number, number>();
    archives.forEach(item => {
      const year = item.year;
      const currentCount = yearMap.get(year) || 0;
      yearMap.set(year, currentCount + item.count);
    });
    return Array.from(yearMap, ([year, count]) => ({
      year: String(year),
      count,
    }));
  }, [archives]);

  const displayArchives = useMemo(() => {
    const totalPostCount = siteConfig?.sidebar?.siteinfo?.totalPostCount || 0;
    const yearArchives = archivesByYear.slice(0, 7);
    if (totalPostCount > 0) {
      yearArchives.push({
        year: "全部文章",
        count: totalPostCount,
      });
    }
    return yearArchives;
  }, [archivesByYear, siteConfig]);

  return (
        <div className={styles.consoleCardGroup} onClick={handleBlankClick}>
          {/* 左侧：最近评论 */}
          <div className={styles.consoleCardGroupLeft} onClick={handleBlankClick}>
            <div className={cn(styles.consoleCard, styles.cardNewestComments)} onClick={handleBlankClick}>
              <div className={styles.cardContent} onClick={handleBlankClick}>
                <div className={styles.authorContentItemTips}>互动</div>
                <div className={styles.cardHorContent}>
                  <span className={styles.authorContentItemTitle}>最近评论</span>
                  <Link href="/recentcomments" prefetch={false} className={styles.goToRecentComments} onClick={onClose} title="最近评论">
                    <ChevronRight size={22} />
                  </Link>
                </div>
              </div>
              <div className={styles.consoleRecentComments} onClick={handleBlankClick}>
                {latestComments.length > 0 ? (
                  latestComments.map(comment => {
                    const commentTitle = comment.target_title || comment.target_path || "评论";
                    return (
                      <div key={comment.id} className={styles.commentCard} onClick={() => goToArticle(comment)}>
                        <div className={styles.commentInfo}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={getAvatarUrl(comment.email_md5)} alt="最近评论头像" />
                          <div>
                            <span className={styles.commentUser}>{comment.nickname}</span>
                          </div>
                          <span className={styles.commentTime}>{formatCommentDate(comment.created_at)}</span>
                        </div>
                        <div
                          className={styles.commentContent}
                          dangerouslySetInnerHTML={{ __html: sanitizeCommentHtml(comment.content_html) }}
                        />
                        <div className={styles.commentTitle} title={commentTitle}>
                          <Icon icon="ri:chat-1-fill" width={12} height={12} />
                          {commentTitle}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className={styles.noComments}>暂无评论</div>
                )}
              </div>
            </div>
          </div>

          {/* 右侧：标签和归档 */}
          <div className={styles.consoleCardGroupRight} onClick={handleBlankClick}>
            {/* 标签卡片 */}
            <div className={cn(styles.consoleCard, styles.tags)} onClick={handleBlankClick}>
              <div className={styles.cardContent} onClick={handleBlankClick}>
                <div className={styles.authorContentItemTips}>标签</div>
                <div className={styles.authorContentItemTitle}>寻找感兴趣的领域</div>
              </div>
              <div className={styles.cardTagCloud} onClick={handleBlankClick}>
                {tags.length > 0 ? (
                  tags.map(tag => (
                    <Link key={tag.id} href={`/tags/${tag.name}/`} prefetch={false} className={styles.tagItem} onClick={onClose}>
                      {tag.name}
                      <sup>{tag.count}</sup>
                    </Link>
                  ))
                ) : (
                  <div className={styles.noTags}>暂无标签</div>
                )}
              </div>
            </div>

            {/* 归档卡片 */}
            <div className={cn(styles.consoleCard, styles.history)} onClick={handleBlankClick}>
              <ul className={styles.cardArchiveList} onClick={handleBlankClick}>
                {displayArchives.map(archive => (
                  <li
                    key={archive.year}
                    className={styles.cardArchiveListItem}
                    onClick={() => goToArchive(archive.year)}
                  >
                    <div className={styles.cardArchiveListLink}>
                      <div className={styles.cardArchiveListDate}>{archive.year}</div>
                      <div className={styles.cardArchiveListCountGroup}>
                        <div className={styles.cardArchiveListCount}>{archive.count}</div>
                        <div className={styles.cardArchiveListCountUnit}>篇</div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

  );
}
