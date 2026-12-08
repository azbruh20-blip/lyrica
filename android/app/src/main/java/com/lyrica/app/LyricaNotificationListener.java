package com.lyrica.app;

import android.content.ComponentName;
import android.content.Context;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.text.TextUtils;

import com.getcapacitor.JSObject;

import java.util.List;

public class LyricaNotificationListener extends NotificationListenerService {
    private static volatile LyricaNotificationListener instance;

    @Override
    public void onListenerConnected() {
        super.onListenerConnected();
        instance = this;
    }

    @Override
    public void onListenerDisconnected() {
        super.onListenerDisconnected();
        if (instance == this) instance = null;
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        // Keep active reference warm for instant polling
        instance = this;
    }

    public static boolean isEnabled(Context ctx) {
        String flat = Settings.Secure.getString(ctx.getContentResolver(), "enabled_notification_listeners");
        if (TextUtils.isEmpty(flat)) return false;
        String pkg = ctx.getPackageName();
        return flat.contains(pkg + "/") || flat.contains(pkg);
    }

    private static List<MediaController> getControllers(Context ctx) {
        try {
            MediaSessionManager mgr = (MediaSessionManager) ctx.getSystemService(Context.MEDIA_SESSION_SERVICE);
            if (mgr == null) return null;
            ComponentName comp = new ComponentName(ctx, LyricaNotificationListener.class);
            return mgr.getActiveSessions(comp);
        } catch (SecurityException se) {
            return null;
        } catch (Throwable t) {
            return null;
        }
    }

    private static MediaController pickBestController(List<MediaController> list) {
        if (list == null || list.isEmpty()) return null;
        MediaController fallback = null;
        for (MediaController mc : list) {
            if (mc == null) continue;
            MediaMetadata md = mc.getMetadata();
            if (md == null) continue;
            String title = md.getString(MediaMetadata.METADATA_KEY_TITLE);
            if (TextUtils.isEmpty(title)) continue;
            PlaybackState ps = mc.getPlaybackState();
            boolean isPlaying = ps != null && ps.getState() == PlaybackState.STATE_PLAYING;
            if (isPlaying) return mc;
            if (fallback == null) fallback = mc;
        }
        return fallback;
    }

    public static JSObject getNowPlaying(Context ctx) {
        JSObject root = new JSObject();
        boolean perm = isEnabled(ctx);
        root.put("spotifyRunning", false);
        root.put("musicRunning", false);
        root.put("permissionError", perm ? "" : "Notification Access");

        if (!perm) {
            root.put("track", JSObject.NULL);
            return root;
        }

        List<MediaController> controllers = getControllers(ctx);
        if (controllers != null) {
            for (MediaController mc : controllers) {
                String pkg = mc.getPackageName();
                if (pkg != null) {
                    if (pkg.contains("spotify")) root.put("spotifyRunning", true);
                    if (pkg.contains("apple") || pkg.contains("music")) root.put("musicRunning", true);
                }
            }
        }

        MediaController best = pickBestController(controllers);
        if (best == null) {
            root.put("track", JSObject.NULL);
            return root;
        }

        MediaMetadata md = best.getMetadata();
        PlaybackState ps = best.getPlaybackState();
        String pkg = best.getPackageName() != null ? best.getPackageName().toLowerCase() : "";
        String source = pkg.contains("spotify") ? "Spotify"
                : (pkg.contains("apple") ? "Apple Music"
                : (pkg.contains("youtube") ? "YouTube Music" : "Media"));

        String title = md.getString(MediaMetadata.METADATA_KEY_TITLE);
        String artist = md.getString(MediaMetadata.METADATA_KEY_ARTIST);
        if (TextUtils.isEmpty(artist)) artist = md.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST);
        String album = md.getString(MediaMetadata.METADATA_KEY_ALBUM);
        long durMs = md.getLong(MediaMetadata.METADATA_KEY_DURATION);

        boolean playing = ps != null && ps.getState() == PlaybackState.STATE_PLAYING;
        double posSec = 0;
        if (ps != null) {
            long posMs = ps.getPosition();
            if (playing && ps.getLastPositionUpdateTime() > 0) {
                long delta = SystemClock.elapsedRealtime() - ps.getLastPositionUpdateTime();
                if (delta > 0 && delta < 3600000) {
                    posMs += (long) (delta * ps.getPlaybackSpeed());
                }
            }
            posSec = Math.max(0, posMs / 1000.0);
        }

        JSObject tr = new JSObject();
        tr.put("source", source);
        tr.put("title", title != null ? title : "");
        tr.put("artist", artist != null ? artist : "");
        tr.put("album", album != null ? album : "");
        tr.put("duration", durMs > 0 ? durMs / 1000.0 : 210.0);
        tr.put("position", posSec);
        tr.put("playing", playing);
        tr.put("t", System.currentTimeMillis());

        if ("Spotify".equals(source)) root.put("spotifyRunning", true);
        if ("Apple Music".equals(source)) root.put("musicRunning", true);
        root.put("track", tr);
        return root;
    }

    public static boolean control(Context ctx, String action, double value) {
        MediaController mc = pickBestController(getControllers(ctx));
        if (mc == null) return false;
        MediaController.TransportControls tc = mc.getTransportControls();
        PlaybackState ps = mc.getPlaybackState();
        switch (action) {
            case "playpause":
                if (ps != null && ps.getState() == PlaybackState.STATE_PLAYING) tc.pause();
                else tc.play();
                return true;
            case "next":
                tc.skipToNext();
                return true;
            case "prev":
                tc.skipToPrevious();
                return true;
            case "seek":
                tc.seekTo((long) (Math.max(0, value) * 1000L));
                return true;
            default:
                return false;
        }
    }
}
