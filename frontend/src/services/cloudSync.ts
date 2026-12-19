import { PlayHistoryEntry, Playlist, Track, UserProfile } from "../types/music";
import { SavedAlbumItem, SavedArtistItem } from "./storage";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

export interface CloudUserPayload {
  profile: UserProfile;
  likes: Track[];
  playlists: Playlist[];
  savedAlbums: SavedAlbumItem[];
  savedArtists: SavedArtistItem[];
  history: PlayHistoryEntry[];
}

export function buildUserKey(user: { id?: string; email?: string }, provider?: string | null): string | null {
  const email = (user.email || "").trim().toLowerCase();
  if (email) return `email:${email}`;
  const id = (user.id || "").trim();
  if (id) return `${provider || "oauth"}:${id}`;
  return null;
}

export async function loadCloudUserData(userKey: string): Promise<Partial<CloudUserPayload> | null> {
  if (!isSupabaseConfigured || !supabase || !userKey) return null;
  try {
    const { data, error } = await supabase
      .from("melodra_user_data")
      .select("profile, likes, playlists, saved_albums, saved_artists, history")
      .eq("user_key", userKey)
      .maybeSingle();

    if (error || !data) return null;
    return {
      profile: (data.profile as UserProfile) || undefined,
      likes: Array.isArray(data.likes) ? (data.likes as Track[]) : [],
      playlists: Array.isArray(data.playlists) ? (data.playlists as Playlist[]) : [],
      savedAlbums: Array.isArray(data.saved_albums) ? (data.saved_albums as SavedAlbumItem[]) : [],
      savedArtists: Array.isArray(data.saved_artists) ? (data.saved_artists as SavedArtistItem[]) : [],
      history: Array.isArray(data.history) ? (data.history as PlayHistoryEntry[]) : [],
    };
  } catch {
    return null;
  }
}

export async function saveCloudUserData(
  userKey: string,
  email: string,
  payload: CloudUserPayload
): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase || !userKey) return false;
  try {
    const { error } = await supabase.from("melodra_user_data").upsert(
      {
        user_key: userKey,
        email: email || null,
        profile: payload.profile,
        likes: payload.likes,
        playlists: payload.playlists,
        saved_albums: payload.savedAlbums,
        saved_artists: payload.savedArtists,
        // Cap synced history at 500 entries to keep payloads small and fast.
        history: payload.history.slice(0, 500),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_key" }
    );
    return !error;
  } catch {
    return false;
  }
}
