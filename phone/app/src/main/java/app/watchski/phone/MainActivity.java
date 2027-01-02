package app.watchski.phone;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.hardware.Sensor;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** Shows the pages kept in assets/ and lends them the phone's GPS, files and settings. */
public final class MainActivity extends Activity implements LocationListener {
    static final String HOME = "https://appassets.androidplatform.net/"; // a name Android keeps for this, never on the net
    private static final int ASK_START = 1;
    private static final int ASK_WATCH = 2;
    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "svg", "image/svg+xml", "png", "image/png");

    private WebView web;
    private LogBook book;
    private boolean front;
    private boolean watching;
    private boolean ready;
    private Invite asking; // a link that waits for the owner's answer
    private boolean odd; // a link that is none
    private Group group;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        book = new LogBook(getFilesDir());
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(Math.min(115, s.getTextZoom()));
        web.setBackgroundColor(Color.TRANSPARENT);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setWebViewClient(new Pages());
        web.addJavascriptInterface(new Bridge(), "Phone");
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(app.watchski.R.color.page));
        root.addView(web);
        group = new Group(this, root, new Group.Ears() {
            @Override
            public void changed() {
                tell("onGroup()");
            }

            @Override
            public void connect(Invite i) {
                link(i);
            }

            @Override
            public void ski() {
                tell("go('ski')");
            }
        });
        root.setOnApplyWindowInsetsListener((v, in) -> { // keep clear of the clock, the camera hole and the home bar
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                group.typing(in.isVisible(WindowInsets.Type.ime()));
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            int light = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (c != null) c.setSystemBarsAppearance(light, light);
        }
        web.loadUrl(HOME + "index.html");
        if (saved == null) opened(getIntent());
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        opened(i);
    }

    private void opened(Intent i) {
        if (i == null || i.getData() == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        setIntent(new Intent(this, MainActivity.class)); // used once
        invited(Invite.of(i.getData()));
    }

    private void invited(Invite i) {
        odd = i == null;
        asking = i;
        if (i != null && i.key == null && i.host.equals(group.host())) { // the page the owner already agreed to
            asking = null;
            group.join(i.host, i.hash);
            tell("go('group')");
        }
        tell("onResume2()");
    }

    /** From now on positions go to this page, whenever their owner shares them. */
    private void link(Invite i) {
        Share s = Invite.share(this);
        new Thread(() -> {
            leave(s);
            s.link("https://" + i.host, i.id, i.key);
            runOnUiThread(() -> {
                group.greet();
                tell("onResume2()");
            });
        }, "ski-link").start();
    }

    private void unlink(Runnable then) {
        Share s = Invite.share(this);
        new Thread(() -> {
            leave(s);
            s.unlink(null);
            runOnUiThread(() -> {
                if (then != null) then.run();
                tell("onResume2()");
            });
        }, "ski-link").start();
    }

    /** The page that is left behind should hear that the sharing is over, if there is signal. */
    private static void leave(Share s) {
        s.off(System.currentTimeMillis(), false);
        if (s.linked()) s.step(System.currentTimeMillis(), -1);
    }

    @Override
    protected void onActivityResult(int why, int how, Intent what) {
        super.onActivityResult(why, how, what);
        if (why == Group.PICK) group.picked(WebChromeClient.FileChooserParams.parseResult(how, what));
    }

    /** Every request is answered from assets/; anything else gets nothing. */
    final class Pages extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            return answer(r.getUrl());
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !r.getUrl().toString().startsWith(HOME);
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            ready = true;
            if (front) tell("onResume2()");
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // the recording goes on, the page is made anew
            recreate();
            return true;
        }
    }

    WebResourceResponse answer(Uri url) {
        String path = url.getPath() == null ? "" : url.getPath().replaceFirst("^/", "");
        String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
        if (url.toString().startsWith(HOME) && type != null && !path.contains("..")) {
            try {
                InputStream in = getAssets().open(path);
                return new WebResourceResponse(type, type.startsWith("image/png") ? null : "utf-8", 200, "OK", Map.of("Cache-Control", "no-cache"), in);
            } catch (IOException e) { // not there
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
    }

    private void tell(String js) {
        if (ready) web.evaluateJavascript("window.ready&&" + js, null);
    }

    private boolean located() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void askFor(int why) {
        List<String> want = new ArrayList<>(List.of(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION));
        if (why == ASK_START && Build.VERSION.SDK_INT >= 33) want.add(Manifest.permission.POST_NOTIFICATIONS);
        requestPermissions(want.toArray(new String[0]), why);
    }

    @Override
    public void onRequestPermissionsResult(int why, String[] names, int[] results) {
        super.onRequestPermissionsResult(why, names, results);
        if (located() && why == ASK_START) SkiService.start(this);
        if (located()) watch(true);
        tell("onResume2()");
    }

    /** Positions for the map while the app is on screen and nothing is being recorded. */
    private void watch(boolean on) {
        LocationManager places = getSystemService(LocationManager.class);
        if (watching) places.removeUpdates(this);
        watching = false;
        if (!on || !front || checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) return;
        if (!places.getAllProviders().contains(LocationManager.GPS_PROVIDER)) return;
        places.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1000, 0, this, Looper.getMainLooper());
        watching = true;
    }

    @Override
    public void onLocationChanged(Location l) {
        tell("onFix('" + SkiService.rowOf(l, Float.NaN) + "')");
    }

    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }

    @Override
    protected void onResume() {
        super.onResume();
        front = true;
        web.onResume();
        group.resume();
        if (located() && !SkiService.recording(this).isEmpty()) SkiService.start(this); // picks up again after the system closed it
        else if (SkiService.recording(this).isEmpty()) SkiService.finish(this); // something from last time the page did not hear
        watch(true);
        tell("onResume2()");
    }

    @Override
    protected void onPause() {
        front = false;
        watch(false);
        web.onPause();
        group.pause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        group.close();
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (!ready) {
            super.onBackPressed();
            return;
        }
        group.back(done -> {
            if (done) return;
            web.evaluateJavascript("window.ready?onBack():false", r -> {
                if (!"true".equals(r)) moveTaskToBack(true);
            });
        });
    }

    /** What the pages may ask of the phone. Called on a thread of the web view. */
    final class Bridge {
        @JavascriptInterface
        public void start() {
            runOnUiThread(() -> {
                if (located()) SkiService.start(MainActivity.this);
                askFor(ASK_START); // also asks for the notification the first time; answers at once when all is allowed
            });
        }

        @JavascriptInterface
        public void stop() {
            SkiService.stop(MainActivity.this);
        }

        @JavascriptInterface
        public String recording() {
            return SkiService.recording(MainActivity.this);
        }

        @JavascriptInterface
        public String days() {
            return book.list();
        }

        @JavascriptInterface
        public String read(String day, double from) {
            return book.read(day, (long) from);
        }

        @JavascriptInterface
        public void remove(String day) {
            if (!day.equals(recording())) book.remove(day);
        }

        @JavascriptInterface
        public String state() {
            boolean gps = getSystemService(LocationManager.class).isLocationEnabled();
            boolean battery = getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName());
            boolean air = getSystemService(SensorManager.class).getDefaultSensor(Sensor.TYPE_PRESSURE) != null;
            return "{\"location\":" + located() + ",\"battery\":" + battery + ",\"gps\":" + gps + ",\"air\":" + air + "}";
        }

        /** linked: the page's name, asking: a page that waits for a yes, on, until, last, note. Never the key. */
        @JavascriptInterface
        public String share() {
            Share s = Invite.share(MainActivity.this);
            Invite a = asking;
            return "{\"linked\":\"" + (s.linked() ? s.site().substring(8) : "") + "\",\"asking\":\"" + (a == null ? "" : a.host) + "\",\"opens\":" + (a != null && a.key == null) + ",\"odd\":" + odd + ",\"on\":" + s.sharing() + ",\"until\":" + s.until() + ",\"last\":" + s.last() + ",\"note\":\"" + s.note() + "\"}";
        }

        @JavascriptInterface
        public void linkAnswer(boolean yes) {
            Invite a = asking;
            asking = null;
            odd = false;
            if (!yes || a == null) return;
            runOnUiThread(() -> {
                group.join(a.host, a.hash);
                if (a.key != null) link(a);
                else if (Invite.share(MainActivity.this).linked()) unlink(null); // another group: nothing more to the old one
                tell("go('group')");
            });
        }

        /** site: the page's name, view: how far it is. */
        @JavascriptInterface
        public String group() {
            return "{\"site\":\"" + group.host() + "\",\"view\":\"" + group.state() + "\"}";
        }

        /** bar: how high the app's own bar is, in the page's pixels. */
        @JavascriptInterface
        public void groupShow(double bar) {
            runOnUiThread(() -> group.show((int) Math.ceil(bar * getResources().getDisplayMetrics().density)));
        }

        @JavascriptInterface
        public void groupHide() {
            runOnUiThread(group::hide);
        }

        /** A pasted invite link becomes the same question as one that was opened. false: there is no link in it. */
        @JavascriptInterface
        public boolean groupPaste(String text) {
            Invite i = Invite.pasted(text);
            if (i != null) runOnUiThread(() -> invited(i));
            return i != null;
        }

        @JavascriptInterface
        public void groupForget() {
            runOnUiThread(() -> unlink(group::forget));
        }

        @JavascriptInterface
        public void noted() {
            Invite.share(MainActivity.this).unlink(null);
        }

        @JavascriptInterface
        public void shareOn() {
            String day = recording();
            Invite.share(MainActivity.this).on(day.isEmpty() ? SkiService.today() : day, System.currentTimeMillis());
            runOnUiThread(() -> {
                if (located() && !recording().isEmpty()) SkiService.start(MainActivity.this); // a running one only looks again
            });
        }

        @JavascriptInterface
        public void shareOff() {
            Invite.share(MainActivity.this).off(System.currentTimeMillis(), false);
            SkiService.finish(MainActivity.this);
            runOnUiThread(() -> {
                if (located() && !recording().isEmpty()) SkiService.start(MainActivity.this);
            });
        }

        @JavascriptInterface
        public void askLocation() {
            runOnUiThread(() -> {
                if (located()) watch(true);
                else if (shouldShowRequestPermissionRationale(Manifest.permission.ACCESS_FINE_LOCATION) || !SkiService.prefs(MainActivity.this).getBoolean("asked", false)) askFor(ASK_WATCH);
                else openSettings(); // Android no longer shows its question after two refusals
                SkiService.prefs(MainActivity.this).edit().putBoolean("asked", true).apply();
            });
        }

        @JavascriptInterface
        public void askBattery() {
            open(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
        }

        @JavascriptInterface
        public void openSettings() {
            open(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
        }

        @JavascriptInterface
        public void openGps() {
            open(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS));
        }

        private void open(Intent i) {
            runOnUiThread(() -> {
                try {
                    startActivity(i);
                } catch (RuntimeException e) { // a phone without that page
                    startActivity(new Intent(Settings.ACTION_SETTINGS));
                }
            });
        }
    }
}
