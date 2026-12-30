"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

const tabs = [
  { name: "Stock",           href: "/inventory" },
  { name: "Purchase orders", href: "/inventory/procurement" },
  { name: "Suppliers",       href: "/inventory/procurement?tab=suppliers" },
  { name: "Marketplace",     href: "/inventory/procurement?tab=marketplace" },
];

export default function InventoryNavTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTabParam = searchParams?.get("tab");

  return (
    <div className="w-full border-b border-slate-200 bg-white">
      <nav aria-label="Inventory Navigation" className="flex items-center gap-0 px-0 overflow-x-auto">
        {tabs.map((tab) => {
          const isMarketplaceTab = tab.href.includes("tab=marketplace");
          const isVendorsTab = tab.href.includes("tab=suppliers");
          const isPOsTab = tab.href === "/inventory/procurement" && !isVendorsTab && !isMarketplaceTab;

          let isActive = false;
          if (isMarketplaceTab) {
            isActive = pathname === "/inventory/procurement" && activeTabParam === "marketplace";
          } else if (isVendorsTab) {
            isActive = pathname === "/inventory/procurement" && activeTabParam === "suppliers";
          } else if (isPOsTab) {
            isActive = pathname === "/inventory/procurement" && activeTabParam !== "suppliers" && activeTabParam !== "marketplace";
          } else {
            // Count stock and Update Stock aren't tabs, so no tab is marked on them
            isActive = pathname === "/inventory";
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "relative py-3.5 px-2.5 text-[13px] sm:px-5 sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap",
                "border-b-2",
                isActive
                  ? "border-[#D3232A] text-slate-900 font-semibold"
                  : "border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300"
              )}
            >
              {tab.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
