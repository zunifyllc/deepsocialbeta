export type PostTextPart = {kind:"text"|"hashtag"|"mention";text:string};
/** Avoid linking email addresses or partial overlong handles. Preserve all text. */
export function tokenizePostText(content:string):PostTextPart[]{
 const parts:PostTextPart[]=[];
 const pattern=/(?<![A-Za-z0-9_@#])(?:#[A-Za-z0-9_]{2,50}|@[A-Za-z0-9_]{3,15})(?![A-Za-z0-9_])/g;
 let cursor=0;
 for(const match of content.matchAll(pattern)){
  const index=match.index!;
  if(index>cursor)parts.push({kind:"text",text:content.slice(cursor,index)});
  parts.push({kind:match[0].startsWith("#")?"hashtag":"mention",text:match[0]});
  cursor=index+match[0].length;
 }
 if(cursor<content.length)parts.push({kind:"text",text:content.slice(cursor)});
 return parts;
}
