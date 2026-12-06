import { Route, Routes } from "react-router-dom";
import { Cafe } from "./pages/Cafe";
import { Enter } from "./pages/Enter";
import { HowProgress } from "./pages/HowProgress";
import { Lobby } from "./pages/Lobby";
import { Name } from "./pages/Name";
import { Progress } from "./pages/Progress";
import { Reports } from "./pages/Reports";
import { Room } from "./pages/Room";
import { Settings } from "./pages/Settings";
import { Staff } from "./pages/Staff";
import { Welcome } from "./pages/Welcome";

export function App() {
  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/enter" element={<Enter />} />
      <Route path="/name" element={<Name />} />
      <Route path="/cafe" element={<Cafe />} />
      <Route path="/lobby" element={<Lobby />} />
      <Route path="/room/:slug" element={<Room />} />
      <Route path="/progress" element={<Progress />} />
      <Route path="/progress/how" element={<HowProgress />} />
      <Route path="/reports" element={<Reports />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/staff" element={<Staff />} />
    </Routes>
  );
}
