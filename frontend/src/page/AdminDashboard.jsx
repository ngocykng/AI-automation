import { useState } from "react";
import {
    Activity,
    ArrowUpRight,
    Check,
    ChevronRight,
    CircleHelp,
    LockKeyhole,
    Settings2,
    ShieldCheck,
    Users,
} from "lucide-react";
import { getUser } from "../services/authService";
import "./AdminDashboard.css";

const modules = [
    {
        id: "users",
        title: "User Management",
        description: "Theo dõi và quản lý tài khoản người dùng.",
        icon: Users,
        preview: ["Danh sách tài khoản", "Trạng thái hoạt động", "Vai trò người dùng"],
    },
    {
        id: "roles",
        title: "Role & Permission Management",
        description: "Thiết lập vai trò và quyền truy cập.",
        icon: ShieldCheck,
        preview: ["Vai trò Admin và User", "Quyền truy cập theo module", "Phân quyền workflow"],
    },
    {
        id: "configuration",
        title: "System Configuration",
        description: "Cấu hình các dịch vụ và tùy chọn hệ thống.",
        icon: Settings2,
        preview: ["Nhà cung cấp AI", "Cấu hình dịch vụ", "Thiết lập môi trường"],
    },
    {
        id: "monitoring",
        title: "System Monitoring",
        description: "Tổng quan tình trạng vận hành hệ thống.",
        icon: Activity,
        preview: ["Trạng thái backend", "Kết nối cơ sở dữ liệu", "Lịch sử chạy workflow"],
    },
    {
        id: "security",
        title: "Security Management",
        description: "Theo dõi các thiết lập bảo mật cơ bản.",
        icon: LockKeyhole,
        preview: ["Chính sách phiên đăng nhập", "Lịch sử bảo mật", "Cấu hình xác thực"],
    },
];

export default function AdminDashboard() {
    const [activeModuleId, setActiveModuleId] = useState(null);
    const user = getUser();
    const activeModule = modules.find((module) => module.id === activeModuleId);
    const ActiveIcon = activeModule?.icon;

    return (
        <div className="admin-page">
            <div className="admin-page-heading">
                <div>
                    <span className="admin-eyebrow">FLOWSTATE / ADMIN</span>
                    <h1>Admin workspace</h1>
                    <p>Quản trị và theo dõi các khu vực chính của hệ thống.</p>
                </div>
                <span className="admin-demo-badge">
                    <CircleHelp size={14} />
                    Giao diện mô phỏng
                </span>
            </div>

            <section className="admin-welcome-card">
                <div className="admin-welcome-icon"><ShieldCheck size={21} /></div>
                <div>
                    <span>ĐANG ĐĂNG NHẬP VỚI QUYỀN ADMIN</span>
                    <h2>Xin chào, {user?.email || "Admin"}</h2>
                    <p>Các mục bên dưới là bản mô phỏng giao diện quản trị.</p>
                </div>
                <div className="admin-welcome-status"><span /> Admin access</div>
            </section>

            <div className="admin-module-heading">
                <div>
                    <h2>Quản lý hệ thống</h2>
                    <p>Chọn một module để xem nội dung minh họa.</p>
                </div>
                <span>{modules.length} MODULES</span>
            </div>

            <section className="admin-module-grid" aria-label="Admin modules">
                {modules.map((module, index) => {
                    const ModuleIcon = module.icon;
                    return (
                        <button
                            className={`admin-module-card${activeModuleId === module.id ? " is-active" : ""}`}
                            key={module.id}
                            type="button"
                            onClick={() => setActiveModuleId(module.id)}
                        >
                            <div className={`admin-module-icon module-tone-${index + 1}`}>
                                <ModuleIcon size={19} />
                            </div>
                            <span className="admin-module-arrow"><ArrowUpRight size={16} /></span>
                            <h3>{module.title}</h3>
                            <p>{module.description}</p>
                            <span className="admin-module-open">Mở module <ChevronRight size={14} /></span>
                        </button>
                    );
                })}
            </section>

            {activeModule && ActiveIcon && (
                <section className="admin-preview-panel" aria-live="polite">
                    <div className="admin-preview-heading">
                        <div className="admin-module-icon module-tone-1"><ActiveIcon size={18} /></div>
                        <div>
                            <span>MODULE PREVIEW</span>
                            <h2>{activeModule.title}</h2>
                        </div>
                    </div>
                    <div className="admin-preview-list">
                        {activeModule.preview.map((item) => (
                            <div className="admin-preview-item" key={item}>
                                <Check size={15} />
                                <span>{item}</span>
                                <span className="admin-preview-placeholder">Sắp triển khai</span>
                            </div>
                        ))}
                    </div>
                    <p className="admin-preview-note">
                        Bản này mới mô phỏng giao diện; các thao tác quản trị và dữ liệu thật chưa được kết nối.
                    </p>
                </section>
            )}
        </div>
    );
}
