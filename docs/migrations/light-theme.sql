-- Preserve existing user settings and support new light/dim preferences.
-- Old dark/black values remain accepted for compatibility but render as light in the new UI.
alter table public.profiles alter column theme_mode set default 'light';
create or replace function public.validate_profile_theme() returns trigger language plpgsql set search_path=public as $$
begin
 if new.accent_color !~* '^#[0-9a-f]{6}$' then raise exception 'accent_color must be a hex color like #1d9bf0'; end if;
 if new.theme_mode not in ('light','dim','dark','black') then raise exception 'invalid theme mode'; end if;
 return new;
end $$;
