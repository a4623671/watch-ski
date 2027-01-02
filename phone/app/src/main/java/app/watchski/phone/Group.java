package app.watchski.phone;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Environment;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.util.Map;

import app.watchski.BuildConfig;
import app.watchski.R;

/**
 * The group's own web page, in a web view of its own that lies over the app's page and never gets the app's bridge.
 * It knows one host: the one the owner agreed to. See GROUP-PAGE.md for the few words the two exchange.
 */
final class Group {
    static final int PICK = 7;
    private static final long PATIENCE = 20_000;

    /** What the page may set off. */
    interface Ears {
        void changed();

        void connect(Invite i);

        void ski();
    }

    private final Activity home;
    private final FrameLayout root;
    private final Ears ears;
    private final SharedPreferences kept;
    private WebView net;
    private String state = ""; // "", loading, ready, failed
    private boolean wanted; // its tab is open
    private boolean front; // the app is on screen
    private int low; // px kept free for the app's own bar
    private boolean typing;
    private String told = ""; // whose sending the page last heard of
    private ValueCallback<Uri[]> picking;
    private final Runnable late = () -> {
        if (state.equals("loading")) fail();
    };

    Group(Activity home, FrameLayout root, Ears ears) {
        this.home = home;
        this.root = root;
        this.ears = ears;
        kept = home.getSharedPreferences("group", Activity.MODE_PRIVATE);
    }

    String host() {
        return kept.getString("host", "");
    }

    String state() {
        return state;
    }

    WebView view() {
        return net;
    }

    boolean seen() {
        return net != null && net.getVisibility() == View.VISIBLE;
    }

    /** The owner agreed to this page. hash: what follows its address, an invite code for example. */
    void join(String host, String hash) {
        if (!host.equals(host())) forget();
        drop(); // a fresh view: only another # would not load the page again
        kept.edit().putString("host", host).apply();
        load("https://" + host + "/" + (hash.isEmpty() ? "" : "#" + hash));
    }

    void forget() {
        String was = host();
        kept.edit().clear().apply();
        drop();
        if (!was.isEmpty()) WebStorage.getInstance().deleteOrigin("https://" + was);
    }

    void show(int bar) {
        wanted = true;
        low = bar;
        if (host().isEmpty()) return;
        boolean refused = !told.isEmpty() && linked().isEmpty(); // the page hands out a new key only once for each load
        if (net == null || state.equals("failed") || refused) load("https://" + host() + "/");
        else if (state.equals("ready")) greet();
        place();
    }

    void hide() {
        wanted = false;
        place();
    }

    /** While somebody types there is no room for the app's bar. */
    void typing(boolean yes) {
        typing = yes;
        place();
    }

    private void place() {
        if (net == null) return;
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) net.getLayoutParams();
        int free = typing ? 0 : low;
        if (p.bottomMargin != free) {
            p.bottomMargin = free;
            net.setLayoutParams(p);
        }
        boolean on = wanted && state.equals("ready");
        net.setVisibility(on ? View.VISIBLE : View.GONE);
        if (on && front) net.onResume();
        else if (!state.equals("loading")) net.onPause(); // out of sight the page closes its open line
    }

    void pause() {
        front = false;
        if (net != null) net.onPause();
    }

    void resume() {
        front = true;
        place();
    }

    void close() {
        drop();
    }

    private void drop() {
        root.removeCallbacks(late);
        picked(null);
        state = "";
        if (net == null) return;
        root.removeView(net);
        net.destroy();
        net = null;
    }

    private void load(String url) {
        if (net == null) make();
        state = "loading";
        told = "";
        place();
        root.removeCallbacks(late);
        root.postDelayed(late, PATIENCE);
        net.onResume();
        net.loadUrl(url);
        ears.changed();
    }

    private void fail() {
        root.removeCallbacks(late);
        state = "failed";
        if (net != null) net.stopLoading();
        place();
        ears.changed();
    }

    /** Tells the page whose position the app sends. */
    void greet() {
        if (net == null) return;
        told = linked();
        net.evaluateJavascript("window.skiApp&&skiApp({linked:'" + told + "',sharing:" + Invite.share(home).sharing() + "})", null);
    }

    private String linked() {
        Share s = Invite.share(home);
        return s.linked() && s.site().equals("https://" + host()) ? s.id() : "";
    }

    /** done(true) when the page itself went a step back. */
    void back(ValueCallback<Boolean> done) {
        if (!seen()) done.onReceiveValue(false);
        else net.evaluateJavascript("window.skiBack?!!skiBack():false", r -> done.onReceiveValue("true".equals(r)));
    }

    void picked(Uri[] what) {
        if (picking != null) picking.onReceiveValue(what);
        picking = null;
    }

    private boolean ours(Uri u) {
        return "https".equals(u.getScheme()) && u.getPort() == -1 && host().equals(u.getHost());
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void make() {
        net = new WebView(home);
        WebSettings s = net.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(Math.min(115, s.getTextZoom()));
        s.setUserAgentString(s.getUserAgentString() + " TomamuSki/" + BuildConfig.VERSION_NAME);
        net.setBackgroundColor(home.getColor(R.color.page));
        net.setOverScrollMode(View.OVER_SCROLL_NEVER);
        net.setWebViewClient(new Pages());
        net.setWebChromeClient(new Asks());
        net.setDownloadListener((url, agent, disposition, type, size) -> save(Uri.parse(url)));
        net.setVisibility(View.GONE);
        root.addView(net, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
    }

    final class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return go(r.getUrl(), r.isForMainFrame(), r.hasGesture());
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (ours(u) || "data".equals(u.getScheme()) || "blob".equals(u.getScheme()) || "about".equals(u.getScheme())) return null; // as usual
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public void onPageStarted(WebView v, String url, Bitmap icon) {
            if (!ours(Uri.parse(url))) v.stopLoading();
        }

        @Override
        public void onPageFinished(WebView v, String url) {
            if (!state.equals("loading") || !ours(Uri.parse(url))) return;
            root.removeCallbacks(late);
            state = "ready";
            place();
            greet();
            ears.changed();
        }

        @Override
        public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
            if (r.isForMainFrame() && ours(r.getUrl())) fail();
        }

        @Override
        public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse a) {
            if (r.isForMainFrame() && ours(r.getUrl())) fail();
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // without this the recording would go down with it
            drop();
            state = "failed";
            ears.changed();
            return true;
        }
    }

    /** Where the page wants to go. Returns true when the web view must not go there. */
    boolean go(Uri u, boolean main, boolean pressed) {
        if ("tomamuski".equals(u.getScheme())) {
            if (!main) return true;
            if ("ski".equals(u.getHost())) ears.ski();
            Invite i = Invite.of(u);
            if (i != null && i.key != null && i.host.equals(host())) ears.connect(i); // the page that the owner agreed to, for itself
            return true;
        }
        if (ours(u)) {
            if (!main || u.getPath() == null || !u.getPath().startsWith("/api/")) return false;
            save(u);
            return true;
        }
        if (main && pressed && "https".equals(u.getScheme())) {
            try {
                home.startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE));
            } catch (ActivityNotFoundException e) { // no browser
            }
        }
        return true;
    }

    private void save(Uri u) {
        String name = u.getLastPathSegment();
        if (!ours(u) || !u.getPath().startsWith("/api/file/") || name == null || !name.matches("[A-Za-z0-9_-][A-Za-z0-9._-]{0,60}")) return;
        home.getSystemService(DownloadManager.class).enqueue(new DownloadManager.Request(u)
                .setTitle(name).setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name));
        Toast.makeText(home, R.string.saving, Toast.LENGTH_LONG).show();
    }

    final class Asks extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> to, FileChooserParams how) {
            picked(null);
            picking = to;
            try {
                home.startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*"), PICK);
            } catch (ActivityNotFoundException e) {
                picked(null);
            }
            return true;
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback to) {
            to.invoke(origin, false, false); // positions come from the app, and only when its owner shares
        }
    }
}
