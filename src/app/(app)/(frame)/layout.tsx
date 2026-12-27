"use client";

import DashboardLayout from "@/components/layout/DashboardLayout";

// One sidebar and top bar for every page in here. They stay mounted while the page changes, so
// don't wrap a page in <DashboardLayout> or <AuthGuard> again.
export default function FrameLayout({ children }: { children: React.ReactNode }) {
  return <DashboardLayout>{children}</DashboardLayout>;
}
