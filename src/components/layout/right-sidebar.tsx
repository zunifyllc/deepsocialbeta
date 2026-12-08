import {SidebarOnClickAAd} from "@/components/ads/feed-ads";
import { Link } from "@tanstack/react-router";
import { SearchBox } from "@/components/search/search-box";
import { TrendingPanel } from "@/components/layout/trending-panel";

export function RightSidebar() {
  return (
    <div className="flex flex-col gap-3">
      <SearchBox />
      <SidebarOnClickAAd />
      <TrendingPanel />
      <Link to="/search" search={{q:"",tab:"people",page:0}} className="rounded-2xl border border-border p-4 text-lg font-bold hover:bg-accent">Find people</Link>
    </div>
  );
}
