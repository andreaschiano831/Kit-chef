import { useLocation } from "react-router-dom";
import TopBar from "./TopBar";
import BottomNav from "./BottomNav";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  return (
    <div style={{ minHeight: "100dvh", background: "var(--bg)" }}>
      <TopBar />
      <main
        key={loc.pathname}
        className="animate-fade-in"
        style={{ paddingTop: 8 }}
      >
        {children}
      </main>
      <BottomNav />
    </div>
  );
}
