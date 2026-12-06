import { BrowserRouter, Route, Routes } from "react-router-dom";
import { StudioProvider, useStudio } from "@/store";
import Overview from "@/pages/overview";
import Episodes from "@/pages/episodes";
import EpisodePage from "@/pages/episode";
import Login from "@/pages/login";
import Insights from "@/pages/insights";
import Story from "@/pages/story";
import SettingsPage from "@/pages/settings";
import ChatPage from "@/pages/chat";
import UsagePage from "@/pages/usage";
import More from "@/pages/more";

function Gate() {
  const { error, state } = useStudio();
  if (error === "signed-out" && !state) return <Login />;
  return (
    <Routes>
      <Route path="/" element={<Overview />} />
      <Route path="/episodes" element={<Episodes />} />
      <Route path="/e/:id" element={<EpisodePage />} />
      <Route path="/insights" element={<Insights />} />
      <Route path="/story" element={<Story />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/chat" element={<ChatPage />} />
      <Route path="/chat/:ep" element={<ChatPage />} />
      <Route path="/more" element={<More />} />
      <Route path="/usage" element={<UsagePage />} />
      <Route path="*" element={<Overview />} />
    </Routes>
  );
}
export default function App() {
  return (
    <BrowserRouter basename="/app">
      <StudioProvider><Gate /></StudioProvider>
    </BrowserRouter>
  );
}
