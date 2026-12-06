export const VIDEO_TYPES = ["video/mp4", "video/webm"] as const;
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024;
export function isPostVideoType(type:string) {
 return (VIDEO_TYPES as readonly string[]).includes(type);
}
export function validatePostVideo(file:{name:string;type:string;size:number}):string|null {
 if(!isPostVideoType(file.type))return "Only MP4 and WebM videos are allowed.";
 if(file.size<=0||file.size>MAX_VIDEO_BYTES)return "Video must be between 1 byte and 20 MB.";
 return null;
}
