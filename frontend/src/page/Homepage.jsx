import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Bot, Check, ChevronRight, CirclePlay, Clock3, GitBranch, Plus, Sparkles, Workflow, Youtube } from "lucide-react";
import { createWorkflow, getWorkflow } from "../services/workflowService";
import "../css/Homepage.css";

const sampleNodes = [
    { icon: Youtube, title: "YouTube trigger", detail: "New video in channel", tone: "node-red", tag: "TRIGGER" },
    { icon: Sparkles, title: "AI summary", detail: "Gemini · summarize video", tone: "node-violet", tag: "AI STEP" },
    { icon: Workflow, title: "Send to workspace", detail: "Save your key insights", tone: "node-blue", tag: "ACTION" },
];

export default function HomePage() {
    const navigate = useNavigate();
    const [openCreate, setOpenCreate] = useState(false);
    const [openList, setOpenList] = useState(false);
    const [name, setName] = useState("");
    const [workflows, setWorkflows] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleCreate = async (event) => {
        event.preventDefault();
        if (!name.trim()) return;
        setLoading(true);
        setError("");
        try {
            const { data } = await createWorkflow({ name: name.trim(), description: "" });
            const workflow = Array.isArray(data) ? data[0] : data;
            if (!workflow?.id) throw new Error("Workflow id not found");
            navigate(`/workflow/${workflow.id}`);
        } catch (err) {
            setError(err.response?.data?.error || "Could not create workflow. Please sign in and try again.");
        } finally {
            setLoading(false);
        }
    };

    const loadWorkflows = async () => {
        try {
            const { data } = await getWorkflow();
            setWorkflows(Array.isArray(data) ? data : []);
            setOpenList(true);
        } catch (err) {
            setError(err.response?.data?.error || "Sign in to see your workflows.");
            setOpenCreate(true);
        }
    };

    return (
        <div className="landing-page">
            <section className="landing-hero">
                <div className="hero-copy">
                    <div className="eyebrow"><span className="eyebrow-spark"><Sparkles size={13} /></span> YOUR IDEAS, IN MOTION</div>
                    <h1>Make AI work<br />for <span>your workflow.</span></h1>
                    <p className="hero-description">Connect the tools you use every day. Build smart automations that take care of the busywork, so you can focus on what matters.</p>
                    <div className="hero-actions">
                        <button className="button-primary" onClick={() => { setError(""); setOpenCreate(true); }}>Build a workflow <ArrowRight size={17} /></button>
                        <button className="button-quiet" onClick={loadWorkflows}>Explore workflows <ArrowUpRight size={16} /></button>
                    </div>
                    <div className="hero-proof"><div className="proof-avatars"><span>A</span><span>J</span><span>M</span><span><Sparkles size={12} /></span></div><p><strong>Less busywork.</strong> More room to think.</p></div>
                </div>

                <div className="workflow-preview" aria-label="Example AI automation workflow">
                    <div className="preview-glow" />
                    <div className="preview-window">
                        <div className="preview-topbar"><div className="window-dots"><i /><i /><i /></div><span className="preview-label"><span className="live-dot" /> WORKFLOW PREVIEW</span><button aria-label="Preview options">···</button></div>
                        <div className="preview-heading"><div><span className="preview-overline">MONDAY MORNING BRIEF</span><h2>Video insights</h2></div><span className="status-pill"><span /> Active</span></div>
                        <div className="workflow-steps">
                            {sampleNodes.map(({ icon: Icon, title, detail, tone, tag }, index) => (
                                <div className="flow-row" key={title}>
                                    <div className={`flow-node-icon ${tone}`}><Icon size={18} /></div>
                                    <div className="flow-node-text"><span>{tag}</span><strong>{title}</strong><small>{detail}</small></div>
                                    <Check className="flow-check" size={15} />
                                    {index < sampleNodes.length - 1 && <div className="flow-connector"><span /></div>}
                                </div>
                            ))}
                        </div>
                        <div className="preview-footer"><span><Clock3 size={13} /> Runs every morning</span><span className="run-state"><span /> All systems go</span></div>
                    </div>
                    <div className="floating-card floating-ai"><span className="float-icon"><Bot size={17} /></span><span><strong>AI is on it</strong><small>3 steps connected</small></span><span className="float-spark">✦</span></div>
                    <div className="floating-card floating-run"><span className="run-check"><Check size={13} /></span><span><strong>Workflow complete</strong><small>Just now · 2.4 sec</small></span></div>
                </div>
                <div className="hero-orb orb-one" /><div className="hero-orb orb-two" />
            </section>

            <section className="landing-bottom">
                <div className="bottom-intro"><span>BUILT TO FLOW</span><p>Everything you need to turn<br />a good idea into a great system.</p></div>
                <div className="feature-item"><div className="feature-icon feature-lilac"><GitBranch size={18} /></div><div><strong>Connect the dots</strong><p>Build visual flows with simple drag and drop.</p></div><ChevronRight size={16} /></div>
                <div className="feature-item"><div className="feature-icon feature-peach"><Bot size={18} /></div><div><strong>Put AI to work</strong><p>Let smart agents handle repetitive tasks.</p></div><ChevronRight size={16} /></div>
                <div className="feature-item"><div className="feature-icon feature-mint"><CirclePlay size={18} /></div><div><strong>See it come together</strong><p>Run, review, and refine in one place.</p></div><ChevronRight size={16} /></div>
            </section>

            {(openCreate || openList) && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setOpenCreate(false); setOpenList(false); } }}>
                {openCreate && <form className="home-modal" onSubmit={handleCreate}>
                    <button type="button" className="modal-x" onClick={() => setOpenCreate(false)} aria-label="Close">×</button>
                    <div className="modal-mark"><Plus size={20} /></div><span className="modal-kicker">START SOMETHING SMART</span><h2>Create a workflow</h2><p>Give your automation a name. You can add steps and connect your tools next.</p>
                    <label htmlFor="workflow-name">Workflow name</label><input id="workflow-name" autoFocus placeholder="e.g. Weekly content digest" value={name} onChange={(event) => setName(event.target.value)} />
                    {error && <div className="modal-error" role="alert">{error}</div>}
                    <div className="modal-actions"><button type="button" className="button-secondary" onClick={() => setOpenCreate(false)}>Cancel</button><button type="submit" className="button-primary" disabled={loading}>{loading ? "Creating…" : "Create workflow"}<ArrowRight size={16} /></button></div>
                </form>}
                {openList && <div className="home-modal workflow-list-modal">
                    <button type="button" className="modal-x" onClick={() => setOpenList(false)} aria-label="Close">×</button><span className="modal-kicker">YOUR WORKSPACE</span><h2>Your workflows</h2><p>Pick up where you left off.</p>
                    <div className="workflow-list">{workflows.length ? workflows.map((workflow) => <button className="workflow-list-item" key={workflow.id} onClick={() => navigate(`/workflow/${workflow.id}`)}><span className="list-flow-icon"><Workflow size={17} /></span><span><strong>{workflow.name}</strong><small>Workflow · {String(workflow.id).slice(0, 8)}</small></span><ArrowRight size={16} /></button>) : <div className="empty-workflows">No workflows yet. Create your first one to get started.</div>}</div>
                    <button className="button-primary list-create" onClick={() => { setOpenList(false); setError(""); setOpenCreate(true); }}>Create a workflow <Plus size={16} /></button>
                </div>}
            </div>}
        </div>
    );
}
