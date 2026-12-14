package app.screennap;

import android.content.Intent;
import android.service.quicksettings.TileService;

// The switch in the pull-down quick settings: tap = screen turning off by itself, on / off
public class Tile extends TileService {
    @Override public void onStartListening() { show(); }
    @Override public void onClick() {
        if (!Nap.allowed(this)) { Intent i = new Intent(this, Main.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivityAndCollapse(i); return; }
        Nap.set(this, !Nap.on(this)); show();
    }
    void show() {
        android.service.quicksettings.Tile t = getQsTile(); if (t == null) return;
        boolean on = Nap.on(this);
        t.setState(on ? android.service.quicksettings.Tile.STATE_ACTIVE : android.service.quicksettings.Tile.STATE_INACTIVE);
        t.setLabel(on ? "Screen off: " + Nap.label(Nap.minutesMs(this)) : "Screen stays on");
        t.updateTile();
    }
}
