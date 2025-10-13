package com.ghani.advvibrate;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;

import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaInterface;
import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.CordovaWebView;

import org.json.JSONArray;
import org.json.JSONException;

/**
 * AdvancedVibrate Cordova plugin
 * action "pattern": un tableau de durées en ms (ex: [200,100,200])
 */
public class AdvancedVibrate extends CordovaPlugin {

    private Vibrator vibrator;

    @Override
    public void initialize(CordovaInterface cordova, CordovaWebView webView) {
        super.initialize(cordova, webView);
        Context ctx = cordova.getActivity().getApplicationContext();

        if (Build.VERSION.SDK_INT >= 31) {
            VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            vibrator = (vm != null) ? vm.getDefaultVibrator() : null;
        } else {
            vibrator = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
        }
    }

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext cb) throws JSONException {
        if (!"pattern".equals(action)) return false;

        if (vibrator == null || !vibrator.hasVibrator()) {
            cb.success();
            return true;
        }

        JSONArray arr = args.optJSONArray(0);
        if (arr == null || arr.length() == 0) {
            cb.success();
            return true;
        }

        long[] timings = toTimings(arr);

        try {
            if (Build.VERSION.SDK_INT >= 26) {
                VibrationEffect effect = VibrationEffect.createWaveform(timings, -1);
                vibrator.vibrate(effect);
            } else {
                @SuppressWarnings("deprecation")
                Vibrator v = vibrator;
                v.vibrate(timings, -1);
            }
            cb.success();
        } catch (Exception e) {
            cb.error(e.getMessage());
        }
        return true;
    }

    /** Convertit [200,100,200] -> [0,200,100,200] (délai initial requis) */
    private long[] toTimings(JSONArray arr) throws JSONException {
        int n = arr.length();
        long[] out = new long[n + 1];
        out[0] = 0L;
        for (int i = 0; i < n; i++) out[i + 1] = Math.max(0, arr.getLong(i));
        return out;
    }

    @Override
    public void onReset() {
        if (vibrator != null) vibrator.cancel();
    }
}
