"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  Check,
  Trash2,
  Loader2,
  Info,
  BookOpen,
  Star,
  Clapperboard,
  Settings,
} from "lucide-react";
import {
  doc,
  writeBatch,
  deleteDoc,
  updateDoc,
} from "firebase/firestore";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { ScrollArea } from "./ui/scroll-area";
import { Badge } from "./ui/badge";
import {
  useAuth,
  useCollection,
  useDoc,
  useFirebaseApp,
  useFirestore,
  useMemoFirebase,
  useUser,
} from "@/firebase";
import { useToast } from "@/hooks/use-toast";
import { cn, getVideoIdFromUrl } from "@/lib/utils";
import type { Following, Lecture, UserProfile } from "@/lib/types";
import {
  enableWebPushNotifications,
  getNotificationPermissionState,
  isPushSubscriptionActive,
  isWebPushSupported,
} from "@/lib/push-notifications";

type NotificationItem = {
  id: string;
  source: "inbox" | "episode";
  title: string;
  body: string;
  href: string;
  lectureId?: string | null;
  thumbnailUrl?: string | null;
  isRead: boolean;
  createdAtMs: number;
  type: "new_lecture" | "series_complete" | "general" | "update";
};

const READ_EP_KEY = "waqfah_read_ep_notifs";
const DISMISSED_EP_KEY = "waqfah_dismissed_ep_notifs";
const READ_BEFORE_KEY = "waqfah_ep_read_before_ts";
const MAX_EPISODE_AGE_MS = 21 * 24 * 60 * 60 * 1000;

function toMillis(val: any): number {
  if (!val) return 0;
  if (typeof val === "number") return val;
  if (typeof val?.toMillis === "function") return val.toMillis();
  if (typeof val?.toDate === "function") return val.toDate().getTime();
  if (typeof val?.seconds === "number") return val.seconds * 1000;
  const parsed = Date.parse(String(val));
  return Number.isFinite(parsed) ? parsed : 0;
}

function loadIdSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === "string")) : new Set();
  } catch {
    return new Set();
  }
}

function saveIdSet(key: string, set: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set).slice(-120)));
  } catch {
    // Ignore storage errors
  }
}

export function NotificationBell() {
  const { user } = useUser();
  const firestore = useFirestore();
  const auth = useAuth();
  const firebaseApp = useFirebaseApp();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [readEpisodeIds, setReadEpisodeIds] = useState<Set<string>>(() => new Set());
  const [dismissedEpisodeIds, setDismissedEpisodeIds] = useState<Set<string>>(() => new Set());
  const [readBeforeTs, setReadBeforeTs] = useState<number>(0);

  const [pushSupported, setPushSupported] = useState(false);
  const [pushActive, setPushActive] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [isEnablingPush, setIsEnablingPush] = useState(false);

  useEffect(() => {
    setMounted(true);
    setReadEpisodeIds(loadIdSet(READ_EP_KEY));
    setDismissedEpisodeIds(loadIdSet(DISMISSED_EP_KEY));

    try {
      const savedTs = Number(localStorage.getItem(READ_BEFORE_KEY) || "0");
      if (Number.isFinite(savedTs) && savedTs > 0) {
        setReadBeforeTs(savedTs);
      } else {
        // On first ever visit, consider lectures older than 3 days already read so initial badge stays tidy.
        const initialBaseline = Date.now() - 3 * 24 * 60 * 60 * 1000;
        localStorage.setItem(READ_BEFORE_KEY, String(initialBaseline));
        setReadBeforeTs(initialBaseline);
      }
    } catch {
      // Ignore storage errors
    }

    setPushSupported(isWebPushSupported());
    setPushActive(isPushSubscriptionActive());
    setPushPermission(getNotificationPermissionState());
  }, []);

  const notificationsPath = user ? `users/${user.uid}/notifications` : null;
  const { data: inboxRaw, isLoading: inboxLoading } = useCollection<any>(
    notificationsPath,
    { orderBy: ["createdAt", "desc"], limit: 25 }
  );

  const followingPath = user ? `users/${user.uid}/following` : null;
  const { data: following } = useCollection<Following>(followingPath);

  const userDocRef = useMemoFirebase(
    () => (user && firestore ? doc(firestore, "users", user.uid) : null),
    [user, firestore]
  );
  const { data: userProfile } = useDoc<UserProfile>(userDocRef);

  const { data: latestLectures, isLoading: lecturesLoading } = useCollection<Lecture>(
    "lectures",
    { orderBy: ["createdAt", "desc"], limit: 12 }
  );

  const enabledFollowedProgramIds = useMemo(() => {
    if (!following?.length) return [] as string[];
    return following
      .filter((f) => f.notificationsEnabled !== false)
      .map((f) => f.programId);
  }, [following]);

  const includeAllEpisodes = userProfile?.notificationSettings?.allNewEpisodes !== false;

  const unifiedNotifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];
    const seenKeys = new Set<string>();

    if (inboxRaw?.length) {
      for (const n of inboxRaw) {
        const href = n.href || "/lectures";
        const dedupKey = n.lectureId ? `lec:${n.lectureId}` : `href:${href}`;
        seenKeys.add(dedupKey);
        items.push({
          id: n.id,
          source: "inbox",
          title: n.title || "إشعار جديد",
          body: n.body || "",
          href,
          lectureId: n.lectureId || null,
          thumbnailUrl:
            typeof n.thumbnailUrl === "string" && /^https:\/\//i.test(n.thumbnailUrl)
              ? n.thumbnailUrl.replace(/\/(maxresdefault|sddefault)\.jpg(\?.*)?$/i, "/mqdefault.jpg$2")
              : null,
          isRead: Boolean(n.isRead),
          createdAtMs: toMillis(n.createdAt) || Date.now(),
          type: n.type || "general",
        });
      }
    }

    if (mounted && latestLectures?.length) {
      const now = Date.now();
      const followedMap = new Map((following || []).map((f) => [f.programId, f]));
      const hasFollows = followedMap.size > 0;

      for (const lec of latestLectures) {
        if (!lec?.slug || !lec?.title) continue;
        if (dismissedEpisodeIds.has(lec.id)) continue;

        const createdMs = toMillis(lec.createdAt) || toMillis(lec.publishedAt);
        if (createdMs && now - createdMs > MAX_EPISODE_AGE_MS) continue;

        const href = `/lectures/${lec.slug}`;
        if (seenKeys.has(`lec:${lec.id}`) || seenKeys.has(`href:${href}`)) continue;

        // Respect per-program notification opt-out & user's global episodes preference
        if (user && hasFollows) {
          const followEntry = lec.programId ? followedMap.get(lec.programId) : undefined;
          if (followEntry) {
            if (followEntry.notificationsEnabled === false) continue;
          } else if (!includeAllEpisodes) {
            continue;
          }
        } else if (user && !includeAllEpisodes) {
          continue;
        }

        const isRead =
          readEpisodeIds.has(lec.id) ||
          (readBeforeTs > 0 && createdMs > 0 && createdMs <= readBeforeTs);

        const videoId = getVideoIdFromUrl(lec.youtubeUrl);
        items.push({
          id: lec.id,
          source: "episode",
          title: lec.programName ? `حلقة جديدة • ${lec.programName}` : "حلقة جديدة",
          body: lec.title,
          href,
          lectureId: lec.id,
          thumbnailUrl: videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : null,
          isRead,
          createdAtMs: createdMs || now,
          type: "new_lecture",
        });
      }
    }

    return items.sort((a, b) => b.createdAtMs - a.createdAtMs).slice(0, 30);
  }, [
    inboxRaw,
    mounted,
    latestLectures,
    following,
    user,
    includeAllEpisodes,
    dismissedEpisodeIds,
    readEpisodeIds,
    readBeforeTs,
  ]);

  const unreadCount = useMemo(
    () => unifiedNotifications.filter((n) => !n.isRead).length,
    [unifiedNotifications]
  );

  const markAllRead = useCallback(async () => {
    const unreadEpisodeItems = unifiedNotifications.filter(
      (n) => n.source === "episode" && !n.isRead
    );
    if (unreadEpisodeItems.length > 0) {
      const nextRead = new Set(readEpisodeIds);
      unreadEpisodeItems.forEach((item) => nextRead.add(item.id));
      setReadEpisodeIds(nextRead);
      saveIdSet(READ_EP_KEY, nextRead);
    }

    const nowTs = Date.now();
    setReadBeforeTs(nowTs);
    try {
      localStorage.setItem(READ_BEFORE_KEY, String(nowTs));
    } catch {
      // Ignore storage errors
    }

    if (!firestore || !user) return;
    const unreadInbox = unifiedNotifications.filter(
      (n) => n.source === "inbox" && !n.isRead
    );
    if (!unreadInbox.length) return;

    const batch = writeBatch(firestore);
    unreadInbox.forEach((n) => {
      const ref = doc(firestore, `users/${user.uid}/notifications/${n.id}`);
      batch.update(ref, { isRead: true });
    });
    try {
      await batch.commit();
    } catch (e) {
      console.error("Failed to mark all as read:", e);
    }
  }, [unifiedNotifications, readEpisodeIds, firestore, user]);

  const markRead = async (item: NotificationItem) => {
    if (item.source === "episode") {
      if (!readEpisodeIds.has(item.id)) {
        const nextRead = new Set(readEpisodeIds);
        nextRead.add(item.id);
        setReadEpisodeIds(nextRead);
        saveIdSet(READ_EP_KEY, nextRead);
      }
      return;
    }

    if (!firestore || !user || item.isRead) return;
    try {
      const ref = doc(firestore, `users/${user.uid}/notifications/${item.id}`);
      await updateDoc(ref, { isRead: true });
    } catch (e) {
      console.error("Failed to mark as read:", e);
    }
  };

  const deleteOne = async (e: React.MouseEvent, item: NotificationItem) => {
    e.preventDefault();
    e.stopPropagation();

    if (item.source === "episode") {
      const nextDismissed = new Set(dismissedEpisodeIds);
      nextDismissed.add(item.id);
      setDismissedEpisodeIds(nextDismissed);
      saveIdSet(DISMISSED_EP_KEY, nextDismissed);
      return;
    }

    if (!firestore || !user) return;
    try {
      const ref = doc(firestore, `users/${user.uid}/notifications/${item.id}`);
      await deleteDoc(ref);
    } catch (e) {
      console.error("Failed to delete notification:", e);
    }
  };

  const handleEnableBrowserPush = async () => {
    setIsEnablingPush(true);
    const result = await enableWebPushNotifications({
      app: firebaseApp,
      auth,
      programIds: enabledFollowedProgramIds,
      includeAllEpisodes,
    });
    setIsEnablingPush(false);
    setPushPermission(getNotificationPermissionState());
    setPushActive(isPushSubscriptionActive());

    if (result.ok) {
      toast({
        title: "تم تفعيل إشعارات المتصفح بنجاح",
        description: "ستصلك تنبيهات فورية عند صدور أي حلقة جديدة.",
      });
    } else {
      toast({
        variant: "destructive",
        title: "تعذر تفعيل الإشعارات الفورية",
        description: result.message || "يرجى المحاولة مرة أخرى.",
      });
    }
  };

  const getIcon = (type: NotificationItem["type"]) => {
    switch (type) {
      case "new_lecture":
        return <Clapperboard className="h-4 w-4 text-primary" />;
      case "series_complete":
        return <Star className="h-4 w-4 text-amber-500" />;
      case "update":
        return <Info className="h-4 w-4 text-emerald-500" />;
      default:
        return <BookOpen className="h-4 w-4 text-primary" />;
    }
  };

  const isLoading = (Boolean(user) && inboxLoading) || lecturesLoading;

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative h-9 w-9 rounded-full border border-border/70 bg-background/80 hover:bg-muted transition-colors shrink-0"
          aria-label="الإشعارات"
        >
          {unreadCount > 0 ? (
            <BellRing className="h-4 w-4 text-primary" />
          ) : (
            <Bell className="h-4 w-4 text-muted-foreground" />
          )}
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-white shadow-sm tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        dir="rtl"
        className="w-[340px] sm:w-[360px] p-0 rounded-2xl overflow-hidden shadow-2xl border-border/60 bg-background/95 backdrop-blur-md"
      >
        <div className="flex items-center justify-between p-4 border-b border-border/50 bg-card/80">
          <div className="flex items-center gap-2">
            <h3 className="font-bold font-headline text-base sm:text-lg">الإشعارات</h3>
            {unreadCount > 0 && (
              <Badge className="rounded-full px-2 py-0 text-[10px] h-4">
                {unreadCount} جديد
              </Badge>
            )}
          </div>
          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-xs text-muted-foreground hover:text-primary"
                onClick={markAllRead}
              >
                <Check className="h-3 w-3 me-1" /> قراءة الكل
              </Button>
            )}
            <Link
              href="/settings?tab=notifications"
              onClick={() => setOpen(false)}
              className="h-7 w-7 rounded-full inline-flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-muted/60 transition-colors"
              title="إعدادات الإشعارات"
              aria-label="إعدادات الإشعارات"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* One-click Web Push opt-in bar */}
        {mounted && pushSupported && !pushActive && pushPermission !== "denied" && (
          <div className="px-4 py-2.5 bg-primary/10 border-b border-primary/20 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-black text-foreground truncate">
                إشعارات الحلقات على المتصفح
              </p>
              <p className="text-[11px] text-muted-foreground truncate">
                تنبيه فوري عند صدور أي حلقة جديدة
              </p>
            </div>
            <Button
              size="sm"
              disabled={isEnablingPush}
              onClick={handleEnableBrowserPush}
              className="h-7 px-3 rounded-full text-[11px] font-black shrink-0"
            >
              {isEnablingPush ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                "تفعيل"
              )}
            </Button>
          </div>
        )}

        <ScrollArea className="h-[360px]">
          {isLoading && unifiedNotifications.length === 0 ? (
            <div className="flex items-center justify-center h-[200px]">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : unifiedNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-[200px] text-muted-foreground gap-2 px-6 text-center">
              <Bell className="h-10 w-10 opacity-20" />
              <p className="text-sm font-bold">لا توجد إشعارات حاليًا</p>
              <p className="text-xs opacity-75">
                ستظهر هنا الحلقات الجديدة فور إضافتها أو استيرادها.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border/30">
              {unifiedNotifications.map((notif) => (
                <div key={`${notif.source}-${notif.id}`} className="relative group">
                  <Link
                    href={notif.href}
                    className={cn(
                      "flex items-start gap-3.5 p-4 transition-colors",
                      notif.isRead
                        ? "opacity-70 hover:opacity-100 hover:bg-muted/35"
                        : "bg-primary/5 hover:bg-primary/10"
                    )}
                    onClick={() => {
                      void markRead(notif);
                      setOpen(false);
                    }}
                  >
                    {notif.thumbnailUrl ? (
                      <div className="mt-0.5 relative h-10 w-16 shrink-0 rounded-lg overflow-hidden border border-border/50 bg-muted">
                        <img
                          src={notif.thumbnailUrl}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className={cn(
                          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/50",
                          !notif.isRead
                            ? "bg-primary/15 text-primary border-primary/30"
                            : "bg-muted"
                        )}
                      >
                        {getIcon(notif.type)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1 pe-4">
                      <p className="text-xs font-extrabold leading-snug text-foreground line-clamp-1">
                        {notif.title}
                      </p>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                        {notif.body}
                      </p>
                      <p className="text-[10px] text-muted-foreground/70">
                        {notif.createdAtMs
                          ? formatDistanceToNow(new Date(notif.createdAtMs), {
                              addSuffix: true,
                              locale: ar,
                            })
                          : "الآن"}
                      </p>
                    </div>
                    {!notif.isRead && (
                      <span className="absolute top-4 right-2 w-2 h-2 rounded-full bg-primary" />
                    )}
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute left-2 bottom-2 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:bg-destructive/10 hover:text-destructive z-10"
                    onClick={(e) => deleteOne(e, notif)}
                    aria-label="حذف الإشعار"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </ScrollArea>

        <div className="p-2 border-t border-border/50 bg-card/50 grid grid-cols-2 gap-1">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="w-full text-xs text-muted-foreground hover:text-primary"
          >
            <Link href="/lectures" onClick={() => setOpen(false)}>
              أحدث الحلقات
            </Link>
          </Button>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="w-full text-xs text-muted-foreground hover:text-primary"
          >
            <Link href="/settings?tab=notifications" onClick={() => setOpen(false)}>
              تفضيلات الإشعارات
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
