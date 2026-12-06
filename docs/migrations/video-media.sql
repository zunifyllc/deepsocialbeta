-- Additive media-kind metadata; existing image rows retain their behavior.
alter table public.media_assets add column if not exists media_kind text not null default 'image' check (media_kind in ('image','video'));
