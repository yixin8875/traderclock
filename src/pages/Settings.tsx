import { useState } from "react";
import SymbolsPage from "./Symbols";
import PeriodsPage from "./Periods";
import KeysPage from "./Keys";
import NewsPage from "./News";
import AlertsPage from "./Alerts";
import GeneralPage from "./General";
import DataPage from "./Data";
import AboutPage from "./About";
import { cn } from "../lib/utils";
import type { PageProps } from "../App";

const TABS = [
  { id: "symbols", label: "交易品种", Comp: SymbolsPage },
  { id: "periods", label: "K 线周期", Comp: PeriodsPage },
  { id: "keys", label: "关键时点", Comp: KeysPage },
  { id: "news", label: "财经日历", Comp: NewsPage },
  { id: "alerts", label: "提醒方式", Comp: AlertsPage },
  { id: "general", label: "外观", Comp: GeneralPage },
  { id: "data", label: "数据", Comp: DataPage },
  { id: "about", label: "关于", Comp: AboutPage },
] as const;

export type SettingsTabId = (typeof TABS)[number]["id"];

export default function SettingsPage({
  initialTab,
  ...props
}: PageProps & { initialTab?: SettingsTabId }) {
  const [tab, setTab] = useState<SettingsTabId>(initialTab ?? "symbols");
  const Active = TABS.find((t) => t.id === tab)!.Comp;

  return (
    <div className="flex h-full min-h-0 flex-col gap-4 min-[900px]:flex-row min-[900px]:gap-6">
      <nav
        aria-label="设置分类"
        className="flex shrink-0 gap-1 overflow-x-auto pb-1 min-[900px]:w-[164px] min-[900px]:flex-col min-[900px]:overflow-visible min-[900px]:pb-0"
      >
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-7 shrink-0 items-center whitespace-nowrap rounded-[6px] px-2.5 text-left text-[13px] transition-colors min-[900px]:w-full",
                active
                  ? "bg-sidebar-accent font-medium text-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
              )}
              type="button"
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          );
        })}
      </nav>
      <div className="min-h-0 min-w-0 flex-1 overflow-auto pr-2">
        <div className="max-w-[680px]">
          <Active {...props} />
        </div>
      </div>
    </div>
  );
}
