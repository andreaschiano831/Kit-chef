import { NavLink } from "react-router-dom";

const items = [
  { to: "/",         icon: "⬛", label: "Home"     },
  { to: "/inventory",icon: "❄️", label: "Giacenze" },
  { to: "/mep",      icon: "📋", label: "MEP"      },
  { to: "/capture",  icon: "🤖", label: "AI"       },
  { to: "/piatti",   icon: "🍽️", label: "Piatti"   },
  { to: "/orders",   icon: "🛒", label: "Spesa"    },
];

export default function BottomNav() {
  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40"
      style={{
        background: "rgba(14,14,14,.96)",
        borderTop: "1px solid rgba(255,255,255,.08)",
        backdropFilter: "blur(16px)",
        WebkitBackdropFilter: "blur(16px)",
      }}
    >
      <div className="container flex justify-around">
        {items.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 px-2 py-2 text-xs font-semibold transition-all ${
                isActive ? "text-gold" : "text-neutral-500"
              }`
            }
          >
            <span className="text-base leading-none">{icon}</span>
            <span className="leading-none">{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
