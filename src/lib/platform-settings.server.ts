import {one} from "./neon/core.server";
import type {PlatformSettings} from "./platform-settings.types";
export async function readPlatformSettings(){
 return one<PlatformSettings>(`select display_name,announcement,ads_enabled,small_enabled,rectangle_enabled,small_interval,rectangle_interval,maintenance_until,maintenance_message,revision,updated_at from public.platform_settings where id=1`);
}
export async function readMaintenance(){
 return one<{maintenance_message:string;maintenance_until:string}>(`select maintenance_message,maintenance_until from public.platform_settings where id=1 and maintenance_until>now()`);
}
