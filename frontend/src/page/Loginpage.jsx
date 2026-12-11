import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { login, setToken } from "../services/authService";
import "../css/Auth.css";

export default function Loginpage() {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault(); setError(""); setLoading(true);
        try { const { data } = await login(email, password); setToken(data.token, data.user); navigate("/workflow"); }
        catch (err) { setError(err.response?.data?.error || "We couldn't sign you in. Check your details and try again."); }
        finally { setLoading(false); }
    };

    return <div className="auth-page"><section className="auth-card">
        <div className="auth-brand-mark"><Sparkles size={19} /></div>
        <span className="auth-eyebrow">WELCOME BACK</span>
        <h1>Good to see you.</h1>
        <p className="auth-intro">Sign in to pick up right where your ideas left off.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <label htmlFor="login-email">Email address</label>
            <div className="auth-input-wrap"><Mail size={17} /><input id="login-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} required onChange={(event) => setEmail(event.target.value)} /></div>
            <div className="auth-label-row"><label htmlFor="login-password">Password</label><span>At least 6 characters</span></div>
            <div className="auth-input-wrap"><LockKeyhole size={17} /><input id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} required minLength={6} onChange={(event) => setPassword(event.target.value)} /><button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Signing you in…" : "Sign in to your workspace"}<ArrowRight size={17} /></button>
        </form>
        <p className="auth-switch">New to AI Automation? <Link to="/register">Create an account <ArrowRight size={14} /></Link></p>
        <div className="auth-trust"><LockKeyhole size={13} /> Your workflows are private and secure</div>
    </section></div>;
}
