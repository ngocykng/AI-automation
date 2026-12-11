import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    ArrowRight,
    Check,
    ChevronDown,
    LogOut,
    Monitor,
    Moon,
    Sparkles,
    Sun,
} from "lucide-react";
import { clearToken, getToken, getUser } from "../../services/authService";
import { useTheme } from "../../context/ThemeContext.js";
import "./Header.css";

const themeOptions = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
];

export default function Header() {
    const navigate = useNavigate();
    const { mode, setMode } = useTheme();
    const [token, setToken] = useState(getToken);
    const [user, setUser] = useState(getUser);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const [themeMenuOpen, setThemeMenuOpen] = useState(false);
    const profileRef = useRef(null);
    const themePickerRef = useRef(null);
    const displayName = user?.name || user?.email?.split("@")[0] || "Tài khoản";
    const avatarInitial = displayName.charAt(0).toLocaleUpperCase() || "U";
    const CurrentThemeIcon = themeOptions.find((option) => option.value === mode)?.icon || Monitor;

    useEffect(() => {
        const syncAuth = () => {
            setToken(getToken());
            setUser(getUser());
        };
        window.addEventListener("auth-change", syncAuth);
        window.addEventListener("storage", syncAuth);
        return () => {
            window.removeEventListener("auth-change", syncAuth);
            window.removeEventListener("storage", syncAuth);
        };
    }, []);

    useEffect(() => {
        if (!profileMenuOpen && !themeMenuOpen) return undefined;

        const closeOnOutsideClick = (event) => {
            if (profileMenuOpen && !profileRef.current?.contains(event.target)) {
                setProfileMenuOpen(false);
            }
            if (themeMenuOpen && !themePickerRef.current?.contains(event.target)) {
                setThemeMenuOpen(false);
            }
        };
        const closeOnEscape = (event) => {
            if (event.key === "Escape") {
                setProfileMenuOpen(false);
                setThemeMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", closeOnOutsideClick);
        document.addEventListener("keydown", closeOnEscape);
        return () => {
            document.removeEventListener("mousedown", closeOnOutsideClick);
            document.removeEventListener("keydown", closeOnEscape);
        };
    }, [profileMenuOpen, themeMenuOpen]);

    const handleLogout = () => {
        setProfileMenuOpen(false);
        clearToken();
        navigate("/login");
    };

    return <header className="site-header">
        <Link className="site-brand" to="/"><span className="site-brand-icon"><Sparkles size={16} /></span><span>flow<span className="brand-accent">state</span></span><span className="brand-beta">AI</span></Link>
        <nav className="site-nav" aria-label="Main navigation">
            <Link className="site-nav-link" to="/">Home</Link>
            <Link className="site-nav-link" to="/workflow">Workflows</Link>
            {token && user?.role === "admin" && (
                <Link className="site-nav-link" to="/admin">Admin</Link>
            )}
            <div className="theme-picker" ref={themePickerRef}>
                <button
                    className="theme-toggle"
                    type="button"
                    aria-label={`Theme: ${mode}`}
                    aria-expanded={themeMenuOpen}
                    onClick={() => setThemeMenuOpen((isOpen) => !isOpen)}
                >
                    <CurrentThemeIcon size={16} />
                    <span>{mode}</span>
                    <ChevronDown size={13} />
                </button>
                {themeMenuOpen && (
                    <div className="theme-menu" role="group" aria-label="Theme mode">
                        {themeOptions.map(({ value, label, icon: ThemeIcon }) => (
                            <button
                                className={`theme-option${mode === value ? " is-selected" : ""}`}
                                key={value}
                                type="button"
                                aria-pressed={mode === value}
                                onClick={() => {
                                    setMode(value);
                                    setThemeMenuOpen(false);
                                }}
                            >
                                <ThemeIcon size={15} />
                                <span>{label}</span>
                                {mode === value && <Check size={14} />}
                            </button>
                        ))}
                    </div>
                )}
            </div>
            {token ? (
                <div
                    className="site-profile"
                    ref={profileRef}
                    onMouseEnter={() => setProfileMenuOpen(true)}
                    onMouseLeave={() => setProfileMenuOpen(false)}
                >
                    <button
                        className="site-avatar-button"
                        type="button"
                        aria-label="Mở menu tài khoản"
                        aria-controls="site-profile-menu"
                        aria-expanded={profileMenuOpen}
                        onClick={() => setProfileMenuOpen(true)}
                    >
                        {user?.avatarUrl ? (
                            <img className="site-avatar-image" src={user.avatarUrl} alt="" />
                        ) : (
                            <span className="site-avatar-fallback">{avatarInitial}</span>
                        )}
                        <ChevronDown className="site-avatar-chevron" size={13} />
                    </button>
                    {profileMenuOpen && (
                        <div className="site-profile-menu" id="site-profile-menu">
                            <div className="site-profile-summary">
                                {user?.avatarUrl ? (
                                    <img className="site-profile-image" src={user.avatarUrl} alt="" />
                                ) : (
                                    <span className="site-profile-image site-avatar-fallback">{avatarInitial}</span>
                                )}
                                <span className="site-profile-copy">
                                    <strong>{displayName}</strong>
                                    {user?.email && <span>{user.email}</span>}
                                </span>
                            </div>
                            <div className="site-profile-divider" />
                            <button className="site-profile-logout" type="button" onClick={handleLogout}>
                                <LogOut size={16} />
                                Đăng xuất
                            </button>
                        </div>
                    )}
                </div>
            ) : (
                <>
                    <Link className="site-login-link" to="/login">Sign in</Link>
                    <Link className="site-signup-link" to="/register">Get started <ArrowRight size={14} /></Link>
                </>
            )}
        </nav>
    </header>;
}
