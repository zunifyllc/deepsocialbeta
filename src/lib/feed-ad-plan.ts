export type FeedAdSize = "small" | "rectangle";
/** Count only rendered posts. At 10, 20, … both requested intervals coincide. */
export function feedAdSizesAfter(postNumber: number): FeedAdSize[] {
 if(!Number.isSafeInteger(postNumber)||postNumber<1)return [];
 const slots:FeedAdSize[]=[];
 if(postNumber%5===0)slots.push("small");
 if(postNumber%10===0)slots.push("rectangle");
 return slots;
}
