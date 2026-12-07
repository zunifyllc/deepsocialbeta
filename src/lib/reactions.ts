export const REACTIONS=[{id:"love",emoji:"❤️",label:"Love"},{id:"laugh",emoji:"😂",label:"Laugh"},{id:"wow",emoji:"😮",label:"Wow"},{id:"sad",emoji:"😢",label:"Sad"},{id:"angry",emoji:"😠",label:"Angry"},{id:"celebrate",emoji:"🎉",label:"Celebrate"}] as const;
export type Reaction=typeof REACTIONS[number]["id"];
export type ReactionCounts=Partial<Record<Reaction,number>>;
export type ReactionState={selected:Reaction|null;counts:ReactionCounts};
