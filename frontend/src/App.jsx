import {
    Routes,
    Route
} from "react-router-dom";
import { Navigate } from "react-router-dom";

import MainLayout from "./page/MainLayout";
// import WorkflowEditorPage from "./page/WorkflowEditorPage";
import HomePage from "./page/Homepage";
import WorkflowPage from "./page/WorkflowPage";
import Loginpage from "./page/Loginpage";
import Registerpage from "./page/Registerpage";
import AdminDashboard from "./page/AdminDashboard";
import { getToken, getUser } from "./services/authService";

function AdminRoute({ children }) {
    const user = getUser();

    if (!getToken()) {
        return <Navigate to="/login" replace />;
    }

    return user?.role === "admin" ? children : <Navigate to="/" replace />;
}

function App() {
    return (
        <Routes>
            <Route element={<MainLayout />}>
                <Route
                    path="/"
                    element={<HomePage />}
                />

                <Route
                    path="/workflow"
                    element={<HomePage />}
                />
                <Route path="/workflow/:id" element={<WorkflowPage />} />
                <Route path="/login" element={<Loginpage />} />
                <Route path="/register" element={<Registerpage />} />
                <Route
                    path="/admin"
                    element={
                        <AdminRoute>
                            <AdminDashboard />
                        </AdminRoute>
                    }
                />

            </Route>
        </Routes>
    );
}

export default App;