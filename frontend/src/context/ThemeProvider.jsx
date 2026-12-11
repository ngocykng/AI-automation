import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeContext } from "./ThemeContext.js";

const THEME_STORAGE_KEY = "app-theme-mode";
const THEME_MODES = new Set(["light", "dark", "system"]);
const SYSTEM_DARK_QUERY = "(prefers-color-scheme: dark)";

function getInitialMode() {
    try {
        const storedMode = localStorage.getItem(THEME_STORAGE_KEY);
        return THEME_MODES.has(storedMode) ? storedMode : "system";
    } catch {
        return "system";
    }
}

function getSystemTheme() {
    const mediaQuery = window.matchMedia?.(SYSTEM_DARK_QUERY);
    return mediaQuery?.matches ? "dark" : "light";
}

export function ThemeProvider({ children }) {
    const [mode, setModeState] = useState(getInitialMode);
    const [systemTheme, setSystemTheme] = useState(getSystemTheme);
    const theme = mode === "system" ? systemTheme : mode;

    useEffect(() => {
        const mediaQuery = window.matchMedia?.(SYSTEM_DARK_QUERY);
        if (!mediaQuery) return undefined;

        const handleSystemThemeChange = (event) => {
            setSystemTheme(event.matches ? "dark" : "light");
        };
        mediaQuery.addEventListener("change", handleSystemThemeChange);
        return () => mediaQuery.removeEventListener("change", handleSystemThemeChange);
    }, []);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        document.documentElement.style.colorScheme = theme;
        try {
            localStorage.setItem(THEME_STORAGE_KEY, mode);
        } catch {
            // The active theme still works when storage is unavailable.
        }
    }, [mode, theme]);

    const setMode = useCallback((nextMode) => {
        if (THEME_MODES.has(nextMode)) {
            setModeState(nextMode);
        }
    }, []);

    const value = useMemo(() => ({ mode, theme, setMode }), [mode, theme, setMode]);

    return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
