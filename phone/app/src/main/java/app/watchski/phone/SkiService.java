package app.watchski.phone;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

import app.watchski.R;

/** Writes the position down once a second, also with the screen off. What it means is worked out by the page. */
public final class SkiService extends Service implements LocationListener, SensorEventListener {
    static final String TAG = "watch-ski";
    private static final String KEY = "recording";
    private static final String SINCE = "since";
    private static final int NOTE = 1;
    private static final int LOST = 2;
    private static final long LONGEST = 13 * 3600_000L; // forgotten in a pocket: stop by itself

    private final Handler main = new Handler(Looper.getMainLooper());
    private LogBook book;
    private PowerManager.WakeLock awake;
    private String day = "";
    private float pressure = Float.NaN;
    private boolean running;

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("ski", MODE_PRIVATE);
    }

    /** The day being recorded, or "". */
    static String recording(Context c) {
        return prefs(c).getString(KEY, "");
    }

    static void start(Context c) {
        String today = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT).format(new Date());
        if (recording(c).isEmpty()) prefs(c).edit().putString(KEY, today).putLong(SINCE, System.currentTimeMillis()).apply();
        c.startForegroundService(new Intent(c, SkiService.class));
    }

    static void stop(Context c) {
        prefs(c).edit().remove(KEY).remove(SINCE).apply();
        c.stopService(new Intent(c, SkiService.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        day = recording(this);
        if (day.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        NotificationManager notes = getSystemService(NotificationManager.class);
        notes.createNotificationChannel(new NotificationChannel("ski", getString(R.string.channel), NotificationManager.IMPORTANCE_LOW));
        try {
            startForeground(NOTE, note(R.string.note_title, R.string.note_text, true), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
        } catch (RuntimeException e) { // the system does not let it come back by itself: ask the skier to open the app
            Log.w(TAG, "not allowed to start: " + e.getClass().getSimpleName());
            notes.notify(LOST, note(R.string.lost_title, R.string.lost_text, false));
            stopSelf();
            return START_NOT_STICKY;
        }
        notes.cancel(LOST);
        if (!running) listen();
        return START_STICKY;
    }

    private Notification note(int title, int text, boolean steady) {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new Notification.Builder(this, "ski").setSmallIcon(R.drawable.ic_note).setContentTitle(getString(title)).setContentText(getString(text))
                .setContentIntent(open).setOngoing(steady).setAutoCancel(!steady).setCategory(Notification.CATEGORY_WORKOUT).build();
    }

    private void listen() {
        if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            stopSelf();
            return;
        }
        running = true;
        book = new LogBook(getFilesDir());
        awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "watch-ski:record");
        awake.acquire(LONGEST);
        LocationManager places = getSystemService(LocationManager.class);
        if (places.getAllProviders().contains(LocationManager.GPS_PROVIDER)) places.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, Looper.getMainLooper());
        SensorManager sensors = getSystemService(SensorManager.class);
        Sensor air = sensors.getDefaultSensor(Sensor.TYPE_PRESSURE);
        if (air != null) sensors.registerListener(this, air, SensorManager.SENSOR_DELAY_NORMAL, main);
    }

    @Override
    public void onLocationChanged(Location l) {
        if (System.currentTimeMillis() - prefs(this).getLong(SINCE, System.currentTimeMillis()) > LONGEST) {
            stop(this);
            return;
        }
        try {
            book.add(day, rowOf(l, pressure));
        } catch (IOException e) {
            Log.w(TAG, "could not write: " + e.getClass().getSimpleName());
        }
    }

    static String rowOf(Location l, float pressure) {
        return LogBook.line(l.getTime(), l.getLatitude(), l.getLongitude(), l.hasAccuracy() ? l.getAccuracy() : 99f,
                l.hasAltitude() ? l.getAltitude() : null, l.hasSpeed() ? l.getSpeed() : null, Float.isNaN(pressure) ? null : pressure);
    }

    @Override
    public void onSensorChanged(SensorEvent e) {
        float p = e.values[0];
        if (p > 500 && p < 1100) pressure = Float.isNaN(pressure) ? p : pressure + (p - pressure) * 0.2f;
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }

    @Override
    public void onDestroy() {
        if (running) {
            getSystemService(LocationManager.class).removeUpdates(this);
            getSystemService(SensorManager.class).unregisterListener(this);
            if (awake.isHeld()) awake.release();
            running = false;
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
