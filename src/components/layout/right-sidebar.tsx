import { Link } from "@tanstack/react-router";
import { SearchBox } from "@/components/search/search-box";
import { TrendingPanel } from "@/components/layout/trending-panel";

export function RightSidebar() {
  return (
    <div className="flex flex-col gap-4">
      <SearchBox />
      <TrendingPanel />
      <Link to="/search" search={{q:"",tab:"people",page:0}} className="rounded-2xl border border-border p-4 font-bold hover:bg-accent">Find people to follow</Link>
    </div>
  );
}
