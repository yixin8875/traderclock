import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Calendar, Clock3, LineChart, Settings as SettingsIcon } from "lucide-react";
import { api, type Config } from "./lib/api";
import TodayPage from "./pages/Today";
import ContractsPage from "./pages/Contracts";
import CalendarPage from "./pages/Calendar";
import SettingsPage, { type SettingsTabId } from "./pages/Settings";
import { applyUiPrefs, loadUiPrefs, type UiPrefs } from "./lib/ui-prefs";
import { autoCheckEnabled, checkForUpdate, isTauriRuntime } from "./lib/updater";
import { Button } from "./components/ui/button";
import { Alert, AlertDescription } from "./components/ui/alert";
import { cn } from "./lib/utils";
import type { Update } from "@tauri-apps/plugin-updater";

const PAGES = [
  { id: "today", label: "今日", Icon: Clock3 },
  { id: "calendar", label: "日历", Icon: Calendar },
  { id: "contracts", label: "合约", Icon: LineChart },
] as const;
type PageId = (typeof PAGES)[number]["id"];

export interface PageProps {
  cfg: Config;
  /** persist=false 只更新界面（后端已经保存过，例如上传提示音） */
  save: (next: Config, opts?: { persist?: boolean }) => Promise<void> | void;
}

export default function App() {
  // 启动页来自纯前端偏好；无效值由 normalizeUiPrefs 收敛回“今日”
  const [page, setPage] = useState<PageId>(() => loadUiPrefs().startPage);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId | undefined>();
  const [pendingUpdate, setPendingUpdate] = useState<Update | null>(null);
  const [cfg, setCfg] = useState<Config | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.getConfig().then(setCfg).catch((e) => setError(String(e)));
    const un = listen<Config>("config-changed", (e) => setCfg(e.payload));
    return () => {
      void un.then((f) => f());
    };
  }, []);

  // 托盘/悬浮条双击打开设置时，主窗口按设置页显示
  useEffect(() => {
    const un = listen("open-settings", () => {
      setSettingsTab(undefined);
      setSettingsOpen(true);
    });
    return () => {
      void un.then((f) => f());
    };
  }, []);

  // 主窗口是被“打开设置”重新创建出来的：事件早于监听注册，改由一次性标记补上
  useEffect(() => {
    if (!isTauriRuntime()) return;
    void api
      .takeSettingsRequest()
      .then((pending) => {
        if (pending) setSettingsOpen(true);
      })
      .catch(() => {
        // 浏览器预览没有后端命令
      });
  }, []);

  // Windows/Linux 用 Ctrl，macOS 用 Command；与原生应用的常见快捷键保持一致
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (e.key === ",") {
        e.preventDefault();
        setSettingsTab(undefined);
        setSettingsOpen(true);
        return;
      }
      const index = ["1", "2", "3"].indexOf(e.key);
      if (index >= 0) {
        e.preventDefault();
        setSettingsOpen(false);
        setPage(PAGES[index].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // 窗口标题显示当前区域，而不是应用名
  useEffect(() => {
    if (!isTauriRuntime()) return;
    const label = settingsOpen ? "设置" : (PAGES.find((p) => p.id === page)?.label ?? "TradeClock");
    void getCurrentWindow()
      .setTitle(label)
      .catch(() => {
        // 浏览器预览没有窗口 API
      });
  }, [page, settingsOpen]);

  // 启动后静默检查一次更新：网络不通就安静跳过，用户仍可在“关于与更新”里手动检查
  useEffect(() => {
    if (!isTauriRuntime() || !autoCheckEnabled()) return;
    let disposed = false;
    const timer = window.setTimeout(() => {
      checkForUpdate()
        .then((next) => {
          if (!disposed && next) setPendingUpdate(next);
        })
        .catch(() => {
          // 离线或 GitHub 暂不可达时不打扰用户
        });
    }, 4000);
    return () => {
      disposed = true;
      window.clearTimeout(timer);
    };
  }, []);

  // 主题/密度在 React 之外也生效：托盘条和浮窗各自读同一份 localStorage。
  // 同时把原生标题栏切到同一明暗，避免深色窗口顶着一条白色边框。
  useEffect(() => {
    const apply = (prefs: UiPrefs) => {
      applyUiPrefs(prefs);
      if (isTauriRuntime()) {
        void getCurrentWindow()
          .setTheme(prefs.theme === "system" ? null : prefs.theme)
          .catch(() => {
            // 浏览器预览没有窗口 API
          });
      }
    };
    apply(loadUiPrefs());
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onSystemTheme = () => apply(loadUiPrefs());
    mq.addEventListener("change", onSystemTheme);
    const un = listen<UiPrefs>("ui-prefs-changed", (e) => apply(e.payload));
    return () => {
      mq.removeEventListener("change", onSystemTheme);
      void un.then((f) => f());
    };
  }, []);

  // 记住主窗口位置和大小：移动/缩放停下 400ms 后写回 Rust 配置，
  // 下次 open_main 在窗口显示前直接按记录创建，不会先居中再跳。
  useEffect(() => {
    if (!("__TAURI_INTERNALS__" in window)) return;
    let disposed = false;
    let timer: number | undefined;
    let unMoved: (() => void) | undefined;
    let unResized: (() => void) | undefined;

    const saveGeometry = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        try {
          const win = getCurrentWindow();
          if (await win.isMaximized()) return;
          // 位置用外框左上角，尺寸用内容区：Rust 端分别对应 position/inner_size，
          // 避免每次启动都把标题栏和边框重复加进窗口大小。
          const [pos, size, sf] = await Promise.all([win.outerPosition(), win.innerSize(), win.scaleFactor()]);
          if (!disposed) {
            await api.saveWindowState(pos.x / sf, pos.y / sf, size.width / sf, size.height / sf);
          }
        } catch {
          // 浏览器预览没有窗口 API
        }
      }, 400);
    };

    void (async () => {
      try {
        const win = getCurrentWindow();
        unMoved = await win.onMoved(saveGeometry);
        unResized = await win.onResized(saveGeometry);
        if (disposed) {
          unMoved();
          unResized();
        }
      } catch {
        // 预览环境忽略
      }
    })();

    return () => {
      disposed = true;
      window.clearTimeout(timer);
      unMoved?.();
      unResized?.();
    };
  }, []);

  // 立即更新界面，再写入磁盘；失败时提示
  const save = (next: Config, opts?: { persist?: boolean }) => {
    setCfg(next);
    if (opts?.persist === false) return Promise.resolve();
    return api
      .setConfig(next)
      .then(setCfg)
      .catch((e) => setError(`保存失败：${e}`));
  };

  const openPage = (id: PageId) => {
    setSettingsOpen(false);
    setPage(id);
  };
  const currentLabel = settingsOpen ? "设置" : (PAGES.find((p) => p.id === page)?.label ?? "");

  return (
    <div className="flex h-full">
      <aside className="flex w-[200px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-2.5 py-3">
        <nav className="flex flex-col gap-0.5" aria-label="主导航">
          <p className="mb-1 px-2 text-[11px] font-medium text-muted-foreground">交易</p>
          {PAGES.map((p) => {
            const active = !settingsOpen && page === p.id;
            return (
              <Button
                key={p.id}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "nav-item h-7 justify-start gap-2 rounded-[6px] border-transparent px-2 text-[13px] font-normal",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground hover:bg-sidebar-accent"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
                variant="ghost"
                onClick={() => openPage(p.id)}
              >
                <p.Icon className={cn("size-4", active ? "text-primary" : "text-muted-foreground")} />
                {p.label}
              </Button>
            );
          })}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-border bg-background/80 px-5 backdrop-blur-xl">
          <h1 className="truncate text-[13px] font-semibold text-foreground">{currentLabel}</h1>
          <div className="flex flex-none items-center gap-1">
            <Button
              aria-label="设置"
              className="text-muted-foreground hover:text-foreground"
              size="icon-sm"
              title="设置 (Ctrl+,)"
              variant="ghost"
              onClick={() => {
                setSettingsTab(undefined);
                setSettingsOpen(true);
              }}
            >
              <SettingsIcon className="size-4" />
            </Button>
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-auto px-6 py-5">
        {pendingUpdate && (
          <Alert className="mb-4 flex items-center justify-between gap-3 py-2" role="status">
            <AlertDescription className="flex flex-row flex-wrap items-center gap-x-1 text-[12.5px] text-foreground">
              发现新版本 <b className="num font-medium">v{pendingUpdate.version}</b>
              <span className="text-muted-foreground">当前 v{pendingUpdate.currentVersion}</span>
            </AlertDescription>
            <span className="flex flex-none items-center gap-1">
              <Button
                size="xs"
                onClick={() => {
                  setSettingsTab("about");
                  setSettingsOpen(true);
                }}
              >
                查看更新
              </Button>
              <Button size="xs" variant="ghost" onClick={() => setPendingUpdate(null)}>
                稍后
              </Button>
            </span>
          </Alert>
        )}
        {error && (
          <Alert className="mb-4 py-2" variant="error">
            <AlertDescription className="text-[12.5px] text-destructive-foreground">{error}</AlertDescription>
          </Alert>
        )}
        {!cfg ? null : settingsOpen ? (
          <SettingsPage key={settingsTab ?? "default"} cfg={cfg} save={save} initialTab={settingsTab} />
        ) : page === "today" ? (
          <TodayPage cfg={cfg} save={save} />
        ) : page === "calendar" ? (
          <CalendarPage />
        ) : (
          <ContractsPage cfg={cfg} save={save} />
        )}
        </main>
      </div>
    </div>
  );
}
