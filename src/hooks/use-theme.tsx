import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";

export type ThemeMode = "light" | "dim";
// Legacy dark/black preferences used the old all-black design. Migrate visually to light.
export function normalizeThemeMode(value:unknown):ThemeMode{return value==="dim"?"dim":"light";}

export const ACCENT_PRESETS: { label: string; value: string }[] = [
  { label: "Blue", value: "#1d9bf0" },
  { label: "Yellow", value: "#ffd400" },
  { label: "Pink", value: "#f91880" },
  { label: "Purple", value: "#7856ff" },
  { label: "Orange", value: "#ff7a00" },
  { label: "Green", value: "#00ba7c" },
];

export const DEFAULT_ACCENT = "#2563eb";
const STORAGE_KEY = "deepsocial.theme";

export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

interface ThemeContextValue {
  accentColor: string;
  themeMode: ThemeMode;
  setTheme: (next: { accentColor?: string; themeMode?: ThemeMode }) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function luminance(rgb:number[]){return rgb.map(v=>{const c=v/255;return c<=0.04045?c/12.92:((c+0.055)/1.055)**2.4;}).reduce((s,v,i)=>s+v*[0.2126,0.7152,0.0722][i]!,0);}
function accessibleAccent(hex:string,mode:ThemeMode){
 let rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 // Keep custom hue while ensuring white-surface contrast for light mode
 // and text contrast against the dim background in optional dim mode.
 const target=mode==="light"?0:255;
 for(let i=0;i<100;i++){
  const l=luminance(rgb);
  if(mode==="light"?1.05/(l+0.05)>=4.5:(l+0.05)/(0.018+0.05)>=4.5)break;
  rgb=rgb.map(v=>Math.round(v+(target-v)*0.10));
 }
 return {color:"#"+rgb.map(v=>v.toString(16).padStart(2,"0")).join(""),foreground:luminance(rgb)>0.179?"#111827":"#ffffff"};
}
function applyTheme(accentColor: string, themeMode: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const accent=accessibleAccent(accentColor,themeMode);
  root.style.setProperty("--primary",accent.color);
  root.style.setProperty("--primary-foreground",accent.foreground);
  root.style.setProperty("--ring",accent.color);
  root.style.setProperty("--sidebar-primary",accent.color);
  root.style.setProperty("--sidebar-ring",accent.color);
  root.dataset["accent"] = accentColor;
  root.classList.remove("theme-black");
  root.classList.toggle("dark", themeMode === "dim");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content",themeMode==="dim"?"#202936":"#ffffff");
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [accentColor, setAccentColor] = useState(DEFAULT_ACCENT);
  const [themeMode, setThemeMode] = useState<ThemeMode>("light");

  // Hydrate from localStorage after mount (avoids SSR mismatch).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as { accentColor?: string; themeMode?: ThemeMode };
      if (saved.accentColor && isHexColor(saved.accentColor)) setAccentColor(saved.accentColor);
      setThemeMode(normalizeThemeMode(saved.themeMode));
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  // Profile is the source of truth once it loads.
  useEffect(() => {
    if (!profile) return;
    if (profile.accent_color && isHexColor(profile.accent_color)) setAccentColor(profile.accent_color);
    setThemeMode(normalizeThemeMode(profile.theme_mode));
  }, [profile]);

  useEffect(() => {
    applyTheme(accentColor, themeMode);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ accentColor, themeMode }));
    } catch {
      /* storage unavailable */
    }
  }, [accentColor, themeMode]);

  const setTheme = useCallback((next: { accentColor?: string; themeMode?: ThemeMode }) => {
    if (next.accentColor && isHexColor(next.accentColor)) setAccentColor(next.accentColor);
    if (next.themeMode) setThemeMode(next.themeMode);
  }, []);

  return <ThemeContext.Provider value={{ accentColor, themeMode, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
