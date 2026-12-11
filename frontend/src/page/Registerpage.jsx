import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { login, register, setToken } from "../services/authService";
import "../css/Auth.css";

export default function Registerpage() {
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault(); setError(""); setLoading(true);
        try { await register(email, password); const { data } = await login(email, password); setToken(data.token, data.user); navigate("/workflow"); }
        catch (err) { setError(err.response?.data?.error || "We couldn't create your account. Please try again."); }
        finally { setLoading(false); }
    };

    return <div className="auth-page"><section className="auth-card auth-card-register">
        <div className="auth-brand-mark"><Sparkles size={19} /></div>
        <span className="auth-eyebrow">A BETTER WAY TO GET THINGS DONE</span>
        <h1>Make room for<br />your best work.</h1>
        <p className="auth-intro">Create your free workspace and let your workflows take it from here.</p>
        <form className="auth-form" onSubmit={handleSubmit}>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <label htmlFor="register-email">Email address</label>
            <div className="auth-input-wrap"><Mail size={17} /><input id="register-email" type="email" autoComplete="email" placeholder="you@example.com" value={email} required onChange={(event) => setEmail(event.target.value)} /></div>
            <div className="auth-label-row"><label htmlFor="register-password">Create a password</label><span>6+ characters</span></div>
            <div className="auth-input-wrap"><LockKeyhole size={17} /><input id="register-password" type={showPassword ? "text" : "password"} autoComplete="new-password" placeholder="Make it hard to guess" value={password} required minLength={6} onChange={(event) => setPassword(event.target.value)} /><button className="password-toggle" type="button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            <div className="password-hint"><Check size={14} className={password.length >= 6 ? "hint-valid" : ""} /> Use at least 6 characters</div>
            <button className="auth-submit" type="submit" disabled={loading}>{loading ? "Creating your workspace…" : "Create your workspace"}<ArrowRight size={17} /></button>
        </form>
        <p className="auth-switch">Already have an account? <Link to="/login">Sign in <ArrowRight size={14} /></Link></p>
        <div className="auth-trust"><LockKeyhole size={13} /> Your workflows are private and secure</div>
    </section></div>;
}
