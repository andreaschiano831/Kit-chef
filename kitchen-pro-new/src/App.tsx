import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./layout/AppShell";

import Dashboard from "./pages/Dashboard";
import Freezer from "./pages/Freezer";
import Orders from "./pages/Orders";
import MEP from "./pages/MEP";
import Members from "./pages/Members";
import Kitchen from "./pages/Kitchen";
import Capture from "./pages/Capture";
import Piatti from "./pages/Piatti";
import Search from "./pages/Search";
import Today from "./pages/Today";
import SwitchUser from "./pages/SwitchUser";
import Join from "./pages/Join";

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/inventory" element={<Freezer />} />
        <Route path="/orders" element={<Orders />} />
        <Route path="/mep" element={<MEP />} />
        <Route path="/members" element={<Members />} />
        <Route path="/kitchen" element={<Kitchen />} />
        <Route path="/capture" element={<Capture />} />
        <Route path="/piatti" element={<Piatti />} />
        <Route path="/search" element={<Search />} />
        <Route path="/today" element={<Today />} />
        <Route path="/switch" element={<SwitchUser />} />
        <Route path="/join" element={<Join />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}
