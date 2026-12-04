import { lazy, Suspense } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { Loading } from "./ui";
const AdminApp = lazy(() => import("./AdminApp"));
const CustomerChat = lazy(() => import("./customer/CustomerChat"));
const DemoAccess = lazy(() => import("./demo/DemoAccess"));
export default function App() {
  const { pathname } = useLocation();
  return (
    <Suspense fallback={<Loading />}>
      {pathname === "/demo" || pathname.startsWith("/demo/") ? (
        <Routes>
          <Route path="/demo/*" element={<DemoAccess />} />
        </Routes>
      ) : pathname === "/chat" || pathname === "/chat/" ? (
        <CustomerChat />
      ) : (
        <AdminApp />
      )}
    </Suspense>
  );
}
