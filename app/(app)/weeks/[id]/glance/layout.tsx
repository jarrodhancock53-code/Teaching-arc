import type { Metadata } from "next";

// A title for the tab before the page has loaded. The page's own heading refines it once it is on screen.
export const metadata: Metadata = { title: "Week at a glance" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
