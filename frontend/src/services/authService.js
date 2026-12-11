import api from "./api";

const TOKEN_KEY = "jwt";
const USER_KEY = "currentUser";
const AUTH_CHANGE_EVENT = "auth-change";

export const setToken = (token, user) => {
    localStorage.setItem(TOKEN_KEY, token);
    if (user) {
        localStorage.setItem(USER_KEY, JSON.stringify(user));
    }
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const clearToken = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

export const getUser = () => {
    const storedUser = localStorage.getItem(USER_KEY);
    if (storedUser) {
        try {
            const user = JSON.parse(storedUser);
            if (user && typeof user.email === "string") {
                return user;
            }
        } catch {
            localStorage.removeItem(USER_KEY);
        }
    }

    const tokenPayload = getToken()?.split(".")[1];
    if (!tokenPayload) {
        return null;
    }

    try {
        const base64 = tokenPayload.replace(/-/g, "+").replace(/_/g, "/");
        const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
        const payload = JSON.parse(new TextDecoder().decode(bytes));
        return typeof payload.email === "string"
            ? { id: payload.userId, email: payload.email, role: payload.role }
            : null;
    } catch {
        return null;
    }
};

export const login = (email, password) =>
    api.post("/auth/login", { email, password });

export const register = (email, password) =>
    api.post("/auth/register", { email, password });
