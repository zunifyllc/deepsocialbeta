import { Fragment } from "react";
import { Link } from "@tanstack/react-router";
import { tokenizePostText } from "@/lib/post-text";

export function PostContent({ content }: { content: string }) {
  return <>{tokenizePostText(content).map((part, i) => {
    if(part.kind==="hashtag")return <Link key={i} to="/explore" search={{hashtag:part.text.slice(1).toLowerCase()}} onClick={e=>e.stopPropagation()} className="text-primary hover:underline">{part.text}</Link>;
    if(part.kind==="mention")return <Link key={i} to="/$username" params={{username:part.text.slice(1).toLowerCase()}} onClick={e=>e.stopPropagation()} className="text-primary hover:underline">{part.text}</Link>;
    return <Fragment key={i}>{part.text}</Fragment>;
  })}</>;
}
