import {EmojiPicker} from "@/components/ui/emoji-picker";
import {ResilientImage} from "@/components/ui/resilient-image";
import { useState, useRef, useEffect } from "react";
import { Image as ImageIcon, X, Loader2, BarChart2, Clock, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { useServerFn } from "@tanstack/react-start";
import { createPost } from "@/lib/posts.functions";
import { VIDEO_TYPES, isPostVideoType, validatePostVideo } from "@/lib/video-rules";
import { PollComposer, type PollDraft } from "./poll-composer";
import { isValidScheduleTime, localInputToIso, formatScheduleTime } from "@/lib/schedule-helpers";
import {
  ALLOWED_MEDIA_TYPES,
  MAX_MEDIA_PER_POST,
  deleteMediaFile,
  uploadMediaFile,
  validateMediaFile,
} from "@/lib/media";

interface PostComposerProps {
  parentPostId?: string;
  placeholder?: string;
  buttonText?: string;
  onSuccess?: () => void;
}

interface MediaItem {
  /** Local object URL used for instant preview. */
  previewUrl: string;
  /** Storage path once the upload finishes. */
  path?: string;
  uploading: boolean;
  kind: "image" | "video";
}

export function PostComposer({
  parentPostId,
  placeholder = "What is happening?!",
  buttonText = "Post",
  onSuccess,
}: PostComposerProps) {
  const { user, profile } = useAuth();
  const [content, setContent] = useState("");
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [poll, setPoll] = useState<PollDraft | null>(null);
  const [scheduleValue, setScheduleValue] = useState("");
  const [showSchedule, setShowSchedule] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const gifInputRef=useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const adding = useRef(false);
  const [addingFiles, setAddingFiles] = useState(false);
  const previewUrls = useRef(new Set<string>());
  const submit = useServerFn(createPost);

  useEffect(() => {
    return () => {
      previewUrls.current.forEach(url => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user || !profile) return null;

  const isUploading = addingFiles || media.some((item) => item.uploading);
  const hasVideo = media.some(item=>item.kind === "video");
  const remaining = 280 - content.length;
  const pollOptions = poll ? poll.options.map((o) => o.trim()).filter(Boolean) : [];
  const pollValid = !poll || pollOptions.length >= 2;
  const scheduleIso = scheduleValue ? localInputToIso(scheduleValue) : null;
  const scheduleValid = !scheduleValue || isValidScheduleTime(scheduleValue);
  const canSubmit =
    (content.trim().length > 0 || media.some(item => !!item.path)) &&
    content.length <= 280 &&
    !isUploading &&
    !isSubmitting &&
    pollValid &&
    scheduleValid;

  const addFiles = async (fileList: FileList | File[]) => {
    if (adding.current || isSubmitting) return;
    setError(null);
    const files = Array.from(fileList);
    const video = files.some(file=>isPostVideoType(file.type));
    if (!files.length) return;
    if (hasVideo || (video && (files.length !== 1 || media.length > 0))) {
      setError("Attach one video or up to four images, not both.");
      return;
    }
    const slots = MAX_MEDIA_PER_POST - media.length;
    if (slots <= 0 || files.length > slots) {
      setError("Attach up to four images or one video.");
      return;
    }
    adding.current=true;
    setAddingFiles(true);
    try {
      for(const file of files){
        const kind=isPostVideoType(file.type)?"video":"image";
        const problem=kind==="video"?validatePostVideo(file):validateMediaFile(file);
        if(problem){setError(problem);continue;}
        const previewUrl=URL.createObjectURL(file);
        previewUrls.current.add(previewUrl);
        setMedia(prev=>[...prev,{previewUrl,uploading:true,kind}]);
        try {
          const path=await uploadMediaFile(file,user.id);
          setMedia(prev=>prev.map(item=>item.previewUrl===previewUrl?{...item,path,uploading:false}:item));
        } catch {
          setError(`${file.name}: upload failed. Please try again.`);
          setMedia(prev=>prev.filter(item=>item.previewUrl!==previewUrl));
          URL.revokeObjectURL(previewUrl);
          previewUrls.current.delete(previewUrl);
        }
      }
    } finally {adding.current=false;setAddingFiles(false);}
  };

  const removeMedia = async (previewUrl: string) => {
    const item = media.find((m) => m.previewUrl === previewUrl);
    setMedia((prev) => prev.filter((m) => m.previewUrl !== previewUrl));
    URL.revokeObjectURL(previewUrl);
    previewUrls.current.delete(previewUrl);
    if (item?.path) {try {await deleteMediaFile(item.path);} catch {setError("Attachment removed from draft, but storage cleanup failed.");}}
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setIsSubmitting(true);
    try {
      const mediaUrls = media.map((item) => item.path).filter((p): p is string => Boolean(p));
      await submit({
        data: {
          content: content.trim(),
          parentPostId,
          mediaUrls,
          ...(scheduleValid && scheduleIso ? { scheduledAt: scheduleIso } : {}),
          ...(poll ? { poll: { options: pollOptions, durationHours: poll.durationHours } } : {}),
        },
      });
      media.forEach((item) => {URL.revokeObjectURL(item.previewUrl);previewUrls.current.delete(item.previewUrl);});
      setContent("");
      setMedia([]);
      setPoll(null);
      setScheduleValue("");
      setShowSchedule(false);
      setError(null);
      onSuccess?.();
    } catch {
      setError("Could not publish your post. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className={`border-b border-border p-4 transition-colors ${isDragging ? "bg-primary/5 ring-2 ring-inset ring-primary" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (e.dataTransfer.files.length > 0) void addFiles(e.dataTransfer.files);
      }}
    >
      <div className="flex gap-3">
        <div className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-full bg-muted">
          {profile.avatar_url ? (
            <ResilientImage src={profile.avatar_url} alt={profile.display_name ?? profile.username}/>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm font-bold text-muted-foreground">
              {(profile.display_name ?? profile.username).charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex-1">
          <Textarea
            data-testid="post-composer-textarea"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={isDragging ? "Drop images or a video to attach" : placeholder}
            rows={parentPostId ? 3 : 4}
            className="min-h-[60px] resize-none border-0 bg-transparent text-xl placeholder:text-muted-foreground focus-visible:ring-0"
          />

          {media.length > 0 && (
            <div
              className={`mt-3 grid gap-2 overflow-hidden rounded-2xl ${media.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}
            >
              {media.map((item) => (
                <div key={item.previewUrl} className="relative aspect-video overflow-hidden rounded-xl bg-muted">
                  {item.kind==="video"?<video src={item.previewUrl} controls playsInline preload="metadata" className="h-full w-full object-contain bg-black" />:<img src={item.previewUrl} alt="Attached image preview" className="h-full w-full object-cover" />}
                  {item.uploading && (
                    <div className="absolute inset-0 flex items-center justify-center bg-background/60">
                      <Loader2 className="h-5 w-5 animate-spin text-foreground" />
                    </div>
                  )}
                  <button
                    type="button"
                    aria-label="Remove attachment"
                    disabled={isUploading || isSubmitting}
                    onClick={() => void removeMedia(item.previewUrl)}
                    className="absolute right-2 top-2 rounded-full bg-background/80 p-1 text-foreground hover:bg-background"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {poll && (
            <PollComposer draft={poll} onChange={setPoll} onRemove={() => setPoll(null)} />
          )}

          {poll && !pollValid && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              Add at least 2 choices to your poll.
            </p>
          )}

          {showSchedule && !parentPostId && (
            <div className="mt-3 rounded-xl border border-border p-3">
              <label className="block text-sm font-medium" htmlFor="schedule-at">
                Schedule for later
              </label>
              <input
                id="schedule-at"
                data-testid="composer-schedule-input"
                type="datetime-local"
                value={scheduleValue}
                onChange={(e) => setScheduleValue(e.target.value)}
                className="mt-2 w-full rounded-lg border border-border bg-transparent p-2 text-sm"
              />
              {scheduleValue && !scheduleValid && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  Pick a time at least 5 minutes from now.
                </p>
              )}
              {scheduleValue && scheduleValid && scheduleIso && (
                <p className="mt-2 text-sm text-muted-foreground">
                  Will be posted on {formatScheduleTime(scheduleIso)}
                </p>
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-1">
              <EmojiPicker disabled={isSubmitting} onChoose={emoji=>setContent(prev=>prev.length+emoji.length<=280?prev+emoji:prev)}/>
              <button type="button" aria-label="Upload GIF" title="Upload your own GIF, up to 5 MB" onClick={()=>gifInputRef.current?.click()} disabled={hasVideo||isUploading||isSubmitting||media.length>=MAX_MEDIA_PER_POST} className="rounded-md border border-primary px-1.5 py-1 text-xs font-bold text-primary hover:bg-primary/10 disabled:opacity-50">GIF</button>
              <input ref={gifInputRef} type="file" accept="image/gif" hidden onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value="";if(file){if(file.type!=="image/gif"){setError("Choose a GIF file.");return;}void addFiles([file]);}}}/>
              <button
                type="button"
                aria-label="Add images"
                onClick={() => fileInputRef.current?.click()}
                disabled={hasVideo || isUploading || isSubmitting || media.length >= MAX_MEDIA_PER_POST}
                className="rounded-full p-2 text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
              >
                <ImageIcon className="h-5 w-5" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={ALLOWED_MEDIA_TYPES.join(",")}
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }}
              />
              <button type="button" aria-label="Add video" title="MP4 or WebM up to 20 MB" onClick={()=>videoInputRef.current?.click()} disabled={media.length>0||isUploading||isSubmitting} className="rounded-full p-2 text-primary hover:bg-primary/10 disabled:opacity-50"><Video className="h-5 w-5" /></button>
              <input ref={videoInputRef} type="file" accept={VIDEO_TYPES.join(",")} className="hidden" onChange={e=>{if(e.target.files)void addFiles(e.target.files);e.target.value="";}} />
              <span className="text-xs text-muted-foreground">{media.length}/{hasVideo?1:MAX_MEDIA_PER_POST}</span>
              {!parentPostId && (
                <button
                  type="button"
                  aria-label="Schedule post"
                  data-testid="composer-schedule-toggle"
                  onClick={() => {
                    setShowSchedule((prev) => !prev);
                    if (showSchedule) setScheduleValue("");
                  }}
                  className={`rounded-full p-2 transition-colors hover:bg-primary/10 ${showSchedule ? "bg-primary/10 text-primary" : "text-primary"}`}
                >
                  <Clock className="h-5 w-5" />
                </button>
              )}
              {!parentPostId && (
                <button
                  type="button"
                  aria-label="Add poll"
                  data-testid="composer-add-poll"
                  onClick={() =>
                    setPoll((prev) => (prev ? null : { options: ["", ""], durationHours: 24 }))
                  }
                  className={`rounded-full p-2 transition-colors hover:bg-primary/10 ${poll ? "bg-primary/10 text-primary" : "text-primary"}`}
                >
                  <BarChart2 className="h-5 w-5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-4">
              <span className={`text-sm ${remaining < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                {remaining < 20 ? remaining : ""}
              </span>
              <Button
                data-testid="post-composer-submit"
                onClick={handleSubmit}
                disabled={!canSubmit}
                className="rounded-full bg-primary px-5 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isSubmitting
                  ? scheduleIso && scheduleValid
                    ? "Scheduling..."
                    : "Posting..."
                  : scheduleIso && scheduleValid
                    ? "Schedule"
                    : buttonText}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
