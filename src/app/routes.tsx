import { createBrowserRouter } from "react-router";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Models } from "./pages/Models";
import { MediaLibrary } from "./pages/MediaLibrary";
import { Upload } from "./pages/Upload";
import { Review } from "./pages/Review";
import { TagManagement } from "./pages/TagManagement";
import { Login } from "./pages/Login";
import { ReviewQueue } from "./pages/ReviewQueue";
import { Settings } from "./pages/Settings";
import { RequireAuth } from "./state/auth/RequireAuth";
import { ForgotPassword } from "./pages/ForgotPassword";

export const router = createBrowserRouter([
  {
    path: "/login",
    Component: Login,
  },
  {
    path: "/forgot-password",
    Component: ForgotPassword,
  },
  {
    path: "/",
    element: (
      <RequireAuth>
        <Layout />
      </RequireAuth>
    ),
    children: [
      { index: true, Component: Dashboard },
      { path: "models", Component: Models },
      { path: "media", Component: MediaLibrary },
      { path: "upload", Component: Upload },
      { path: "review", Component: ReviewQueue },
      { path: "bulk-review", Component: Review },
      { path: "tags", Component: TagManagement },
      { path: "settings", Component: Settings },
    ],
  },
]);
