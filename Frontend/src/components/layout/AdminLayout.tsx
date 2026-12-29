
import { NavLink, useNavigate } from "react-router-dom";
import {
    FiFileText,
    FiClock,
    FiSettings,
    FiLock,
    FiLogOut,
} from "react-icons/fi";
import { useAuth } from "../../context/AuthContext";

interface AdminLayoutProps {
    children: React.ReactNode;
}

const AdminLayout = ({ children }: AdminLayoutProps) => {
    const { logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();
            navigate("/login", { replace: true });
        } catch (error) {
            console.error("Logout failed:", error);
        }
    };

    const linkClass = ({ isActive }: { isActive: boolean }) =>
        `flex items-center gap-3 rounded-md px-4 py-3 font-mono text-xs uppercase tracking-wider transition-colors ${isActive
            ? "bg-[#F4B400]/10 text-[#F4B400] border-l-2 border-[#F4B400]"
            : "text-[#99999D] hover:bg-[#1D1D20] hover:text-[#F4B400]"
        }`;

    return (
        <div className="min-h-screen">
            {/* Desktop Admin Sidebar */}
            <aside className="fixed left-0 top-0 z-40 hidden h-screen w-64 flex-col border-r border-[#252528] bg-[#101012] px-5 py-6 md:flex">
                {/* Logo */}
                <div className="mb-8 flex items-center gap-3 px-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center border-2 border-[#F4B400] font-mono text-sm font-bold text-[#F4B400]">
                        SEW
                    </span>

                    <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold uppercase leading-snug tracking-[0.08em] text-[#EDEDED]">
                            Shreya Engineering Works
                        </p>
                       
                    </div>
                </div>

                <div className="border-t border-[#252528]" />

                {/* Top Navigation */}
                <div className="mt-7">
                    <p className="mb-3 px-4 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F4B400]">
                        Workspace
                    </p>

                    <nav className="space-y-2">
                        <NavLink to="/invoice" className={linkClass}>
                            <FiFileText size={17} />
                            Invoice
                        </NavLink>

                        <NavLink to="/admin/receipts" className={linkClass}>
                            <FiClock size={17} />
                            Invoice History
                        </NavLink>
                    </nav>
                </div>

                {/* Bottom Navigation */}
                <div className="mt-auto">
                    <div className="mb-5 border-t border-[#252528]" />

                    <p className="mb-3 px-4 font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F4B400]">
                        Preferences
                    </p>

                    <nav className="space-y-2">
                        <NavLink to="/settings" className={linkClass}>
                            <FiSettings size={17} />
                            Business Settings
                        </NavLink>

                        <NavLink to="/change-password" className={linkClass}>
                            <FiLock size={17} />
                            Password Settings
                        </NavLink>

                        <button
                            type="button"
                            onClick={handleLogout}
                            className="flex w-full items-center gap-3 rounded-md px-4 py-3 text-left font-mono text-xs uppercase tracking-wider text-[#D9483A] transition-colors hover:bg-[#D9483A]/10 hover:text-[#E8695D]"
                        >
                            <FiLogOut size={17} />
                            Logout
                        </button>
                    </nav>


                </div>
            </aside>

            {/* Admin Page Content */}
            <div className="min-h-screen md:ml-64">
                {children}
            </div>
        </div>
    );
};

export default AdminLayout;
