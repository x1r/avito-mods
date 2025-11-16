import { Link, Navigate, Route, Routes } from "react-router-dom";
import Ads from "./pages/Ads";
import Item from "./pages/Item";
import Stats from "./pages/Stats";
import { ModeToggle } from "./components/ui/mode-toggle";

function App() {
  return (
    <div className="min-h-svh bg-background text-foreground">
      <header className="border-b bg-background">
        <div className="container mx-auto flex h-14 items-center gap-4 px-4">
          <Link
            to="/list"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Объявления
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <ModeToggle />
          </div>
          <Link
            to="/stats"
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Статистика
          </Link>
        </div>
      </header>
      <main className="container mx-auto px-4 py-6">
        <Routes>
          <Route path="/" element={<Navigate to="/list" replace />} />
          <Route path="/list" element={<Ads />} />
          <Route path="/item/:id" element={<Item />} />
          <Route path="/stats" element={<Stats />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
