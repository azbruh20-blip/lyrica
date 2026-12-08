package com.lyrica.app;

import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "LyricaMediaSync")
public class LyricaMediaSyncPlugin extends Plugin {

    @PluginMethod
    public void getNowPlaying(PluginCall call) {
        call.resolve(LyricaNotificationListener.getNowPlaying(getContext()));
    }

    @PluginMethod
    public void control(PluginCall call) {
        String action = call.getString("action", "");
        String target = call.getString("target", "");
        Double valObj = call.getDouble("value", 0.0);
        double value = valObj != null ? valObj : 0.0;

        if ("open".equals(action)) {
            boolean opened = openApp(target);
            JSObject res = new JSObject();
            res.put("ok", opened);
            call.resolve(res);
            return;
        }

        boolean ok = LyricaNotificationListener.control(getContext(), action, value);
        JSObject res = new JSObject();
        res.put("ok", ok);
        call.resolve(res);
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        try {
            Intent i = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("Unable to open Notification Access settings", e);
        }
    }

    private boolean openApp(String target) {
        PackageManager pm = getContext().getPackageManager();
        String pkg = "Apple Music".equalsIgnoreCase(target) ? "com.apple.android.music" : "com.spotify.music";
        Intent launch = pm.getLaunchIntentForPackage(pkg);
        if (launch != null) {
            launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(launch);
            return true;
        }
        try {
            String uri = "Apple Music".equalsIgnoreCase(target) ? "https://music.apple.com" : "spotify://";
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(uri));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            return true;
        } catch (Throwable t) {
            return false;
        }
    }
}
