package app.screennap;

import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;

// The one switch: ON = the screen turns off by itself after the picked time with no touching.
// OFF = it stays on (the longest time Android allows). The picked time is kept for when it's turned on again.
public class Nap {
    static final int NEVER = Integer.MAX_VALUE;
    static SharedPreferences p(Context c) { return c.getSharedPreferences("nap", 0); }
    static boolean allowed(Context c) { return Settings.System.canWrite(c); }
    static int minutesMs(Context c) { return p(c).getInt("ms", 60000); }
    static int current(Context c) { try { return Settings.System.getInt(c.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT); } catch (Exception e) { return 60000; } }
    static boolean on(Context c) { return current(c) < 24 * 3600 * 1000; }
    static boolean set(Context c, boolean on) {
        if (!allowed(c)) return false;
        try { Settings.System.putInt(c.getContentResolver(), Settings.System.SCREEN_OFF_TIMEOUT, on ? minutesMs(c) : NEVER); return true; } catch (Exception e) { return false; }
    }
    static void pick(Context c, int ms) { p(c).edit().putInt("ms", ms).apply(); if (on(c)) set(c, true); }
    static String label(int ms) { return ms < 60000 ? (ms / 1000) + " seconds" : (ms / 60000) + (ms == 60000 ? " minute" : " minutes"); }
}
