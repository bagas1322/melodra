import React from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { MelodraProvider } from "./store/useMelodraStore";
import { AuthProvider } from "./context/AuthContext";
import { InstallProvider } from "./context/InstallContext";
import { AppShell } from "./components/layout/AppShell";
import { YouTubeAudioFallback } from "./components/common/YouTubeAudioFallback";
import { HomePage } from "./pages/HomePage";
import { DiscoverPage } from "./pages/DiscoverPage";
import { SearchPage } from "./pages/SearchPage";
import { LibraryPage } from "./pages/LibraryPage";
import { LikedSongsPage } from "./pages/LikedSongsPage";
import { ProfilePage } from "./pages/ProfilePage";
import { NowPlayingPage } from "./pages/NowPlayingPage";
import { WrappedPage } from "./pages/WrappedPage";
import { ShareLyricsPage } from "./pages/ShareLyricsPage";
import { PosterMakerPage } from "./pages/PosterMakerPage";
import { AmbientPage } from "./pages/AmbientPage";
import { ListenTogetherLobbyPage } from "./pages/ListenTogetherLobbyPage";
import { ListenTogetherRoomPage } from "./pages/ListenTogetherRoomPage";
import { AlbumDetailPage } from "./pages/AlbumDetailPage";
import { PlaylistDetailPage } from "./pages/PlaylistDetailPage";
import { ArtistDetailPage } from "./pages/ArtistDetailPage";
import { AuthCallbackPage } from "./pages/AuthCallbackPage";
import { SettingsIndexPage } from "./pages/settings/SettingsIndexPage";
import { ProfileSettingsPage } from "./pages/settings/ProfileSettingsPage";
import { AppearanceSettingsPage } from "./pages/settings/AppearanceSettingsPage";
import { LanguageSettingsPage } from "./pages/settings/LanguageSettingsPage";
import { TypographySettingsPage } from "./pages/settings/TypographySettingsPage";
import { PlaybackSettingsPage } from "./pages/settings/PlaybackSettingsPage";
import { AudioLabSettingsPage } from "./pages/settings/AudioLabSettingsPage";
import { SharingSettingsPage } from "./pages/settings/SharingSettingsPage";
import { DataSettingsPage } from "./pages/settings/DataSettingsPage";
import { HistorySettingsPage } from "./pages/settings/HistorySettingsPage";
import { AboutSettingsPage } from "./pages/settings/AboutSettingsPage";

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  const isNowPlaying = location.pathname.startsWith("/now-playing");
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        initial={isNowPlaying ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={isNowPlaying ? { opacity: 0 } : { opacity: 0, y: -6 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        style={{ willChange: "transform, opacity" }}
        className="w-full min-h-full"
      >
        <Routes location={location}>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<HomePage />} />
          <Route path="/discover" element={<DiscoverPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/library" element={<LibraryPage />} />
          <Route path="/liked" element={<LikedSongsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/now-playing" element={<NowPlayingPage />} />
          <Route path="/wrapped" element={<WrappedPage />} />
          <Route path="/share-lyrics" element={<ShareLyricsPage />} />
          <Route path="/poster-maker" element={<PosterMakerPage />} />
          <Route path="/ambient" element={<AmbientPage />} />
          <Route path="/listen-together" element={<ListenTogetherLobbyPage />} />
          <Route path="/room/:roomId" element={<ListenTogetherRoomPage />} />
          <Route path="/album/:id" element={<AlbumDetailPage />} />
          <Route path="/playlist/:id" element={<PlaylistDetailPage />} />
          <Route path="/artist/:id" element={<ArtistDetailPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/settings" element={<SettingsIndexPage />} />
          <Route path="/settings/profile" element={<ProfileSettingsPage />} />
          <Route path="/settings/appearance" element={<AppearanceSettingsPage />} />
          <Route path="/settings/language" element={<LanguageSettingsPage />} />
          <Route path="/settings/typography" element={<TypographySettingsPage />} />
          <Route path="/settings/playback" element={<PlaybackSettingsPage />} />
          <Route path="/settings/audio-lab" element={<AudioLabSettingsPage />} />
          <Route path="/settings/sharing" element={<SharingSettingsPage />} />
          <Route path="/settings/data" element={<DataSettingsPage />} />
          <Route path="/settings/history" element={<HistorySettingsPage />} />
          <Route path="/settings/about" element={<AboutSettingsPage />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
};

export const App: React.FC = () => {
  return (
    <MotionConfig reducedMotion="user">
      <InstallProvider>
        <AuthProvider>
          <MelodraProvider>
            <BrowserRouter>
              <YouTubeAudioFallback />
              <AppShell>
                <AnimatedRoutes />
              </AppShell>
            </BrowserRouter>
          </MelodraProvider>
        </AuthProvider>
      </InstallProvider>
    </MotionConfig>
  );
};

export default App;
