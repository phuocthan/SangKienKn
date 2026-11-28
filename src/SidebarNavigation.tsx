import { useEffect, useState } from "react";
import type { AppIcon } from "./icons";
import { MenuThem } from "./green-icons";

export type NavigationItem<T extends string> = {
  id: T;
  label: string;
  icon: AppIcon;
  /** One- or two-word visible label; the full label stays the accessible name. */
  short?: string;
  count?: number;
  /** Sidebar group heading shown above the first item of each group. */
  group?: string;
  /** On phones, kept behind the "Thêm" button instead of the bottom bar. */
  overflow?: boolean;
};

export function SidebarNavigation<T extends string>({
  items,
  page,
  onNavigate,
  extra,
}: {
  items: NavigationItem<T>[];
  page: T;
  onNavigate: (page: T) => void;
  /** Account actions shown inside the phone "Thêm" sheet. */
  extra?: React.ReactNode;
}) {
  const [more, setMore] = useState(false);
  const overflowActive = items.some(
    (item) => item.overflow && item.id === page,
  );
  useEffect(() => {
    if (!more) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMore(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [more]);
  return (
    <nav
      aria-label="Điều hướng chính"
      className={more ? "is-more-open" : undefined}
    >
      {items.map((item, index) => (
        <div
          className={`nav-entry ${item.overflow ? "is-overflow" : ""}`}
          key={item.id}
        >
          {item.group && item.group !== items[index - 1]?.group && (
            <p className="nav-group" aria-hidden="true">
              {item.group}
            </p>
          )}
          <button
            type="button"
            className={`nav-item ${page === item.id ? "active" : ""}`}
            data-page={item.id}
            aria-label={item.label}
            aria-current={page === item.id ? "page" : undefined}
            onClick={() => {
              setMore(false);
              onNavigate(item.id);
            }}
          >
            <item.icon size={22} aria-hidden="true" />
            <span className="nav-label">
              <span className="nav-label-text">{item.label}</span>
              {item.short && (
                <span className="nav-label-short" aria-hidden="true">
                  {item.short}
                </span>
              )}
            </span>
            {!!item.count && (
              <span className="nav-count" aria-hidden="true">
                {item.count}
              </span>
            )}
          </button>
        </div>
      ))}
      <button
        type="button"
        className={`nav-item nav-more ${overflowActive ? "active" : ""}`}
        aria-expanded={more}
        aria-label="Thêm mục"
        onClick={() => setMore((value) => !value)}
      >
        <MenuThem size={22} aria-hidden="true" />
        <span className="nav-label">
          <span className="nav-label-text">Thêm</span>
        </span>
      </button>
      {more && extra && <div className="nav-more-extra">{extra}</div>}
      {more && (
        <button
          type="button"
          className="nav-more-backdrop"
          aria-label="Đóng menu"
          tabIndex={-1}
          onClick={() => setMore(false)}
        />
      )}
    </nav>
  );
}
