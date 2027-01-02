package app.watchski.phone;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;
import static org.robolectric.Shadows.shadowOf;

import android.Manifest;
import android.app.Application;
import android.content.Intent;
import android.location.Location;
import android.location.LocationManager;
import android.net.Uri;
import android.util.Base64;
import android.os.Looper;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

import app.watchski.R;

import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.RuntimeEnvironment;
import org.robolectric.android.controller.ActivityController;
import org.robolectric.android.controller.ServiceController;
import org.robolectric.annotation.Config;

import java.util.Scanner;

@RunWith(RobolectricTestRunner.class)
@Config(sdk = {30, 34, 35})
public class PhoneTest {
    private final Application app = RuntimeEnvironment.getApplication();
    private LocationManager places;

    @Before
    public void setUp() {
        Invite.forget();
        places = app.getSystemService(LocationManager.class);
        shadowOf(places).setProviderEnabled(LocationManager.GPS_PROVIDER, true);
    }

    private static Location at(long t) {
        Location l = new Location(LocationManager.GPS_PROVIDER);
        l.setTime(t);
        l.setElapsedRealtimeNanos(t * 1_000_000);
        l.setLatitude(43.07);
        l.setLongitude(142.6);
        l.setAccuracy(5);
        l.setAltitude(700);
        l.setSpeed(8);
        return l;
    }

    @Test
    public void recordsWithoutTheScreenAndStops() {
        shadowOf(app).grantPermissions(Manifest.permission.ACCESS_FINE_LOCATION);
        SkiService.start(app);
        Intent asked = shadowOf(app).getNextStartedService();
        assertEquals(SkiService.class.getName(), asked.getComponent().getClassName());
        String day = SkiService.recording(app);
        assertTrue(day.matches("\\d{4}-\\d{2}-\\d{2}"));
        ServiceController<SkiService> s = Robolectric.buildService(SkiService.class, asked).create().startCommand(0, 1);
        assertNotNull(shadowOf(s.get()).getLastForegroundNotification());
        long now = System.currentTimeMillis();
        for (int i = 0; i < 3; i++) {
            shadowOf(places).simulateLocation(at(now + i * 1000));
            shadowOf(Looper.getMainLooper()).idle();
        }
        String text = new LogBook(app.getFilesDir()).read(day, 0);
        assertEquals(3, text.split("\n").length);
        assertTrue(text.startsWith(now + ",43.070000,142.600000,5.0,700.0,8.00,"));
        SkiService.stop(app);
        s.destroy();
        assertEquals("", SkiService.recording(app));
        shadowOf(places).simulateLocation(at(now + 9000));
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals(text, new LogBook(app.getFilesDir()).read(day, 0));
    }

    @Test
    public void givesOnlyItsOwnPages() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity a = c.get();
        WebResourceResponse page = a.answer(Uri.parse(MainActivity.HOME + "index.html"));
        assertEquals("text/html", page.getMimeType());
        String html = new Scanner(page.getData(), "UTF-8").useDelimiter("\\A").next();
        assertTrue(html.contains("app.js"));
        for (String f : new String[] {"app.js", "app.css", "lib/three.js", "teach/player.js", "ski/tomamu.js", "ui/ski.js"}) assertEquals(f, 200, a.answer(Uri.parse(MainActivity.HOME + f)).getStatusCode());
        assertEquals(404, a.answer(Uri.parse("https://example.com/app.js")).getStatusCode());
        assertEquals(404, a.answer(Uri.parse(MainActivity.HOME + "../AndroidManifest.xml")).getStatusCode());
        c.pause().stop().destroy();
    }

    @Test
    public void asksForThePositionFirst() {
        MainActivity a = Robolectric.buildActivity(MainActivity.class).setup().get();
        a.new Bridge().start();
        shadowOf(Looper.getMainLooper()).idle();
        assertEquals("", SkiService.recording(app));
        assertNull(shadowOf(app).getNextStartedService());
        assertTrue(shadowOf(a).getLastRequestedPermission().requestedPermissions[0].endsWith("FINE_LOCATION"));
        assertTrue(a.new Bridge().state().contains("\"location\":false"));
        WebView web = (WebView) ((android.view.ViewGroup) ((android.view.ViewGroup) a.findViewById(android.R.id.content)).getChildAt(0)).getChildAt(0);
        assertEquals(MainActivity.HOME + "index.html", shadowOf(web).getLastLoadedUrl());
        assertFalse(web.getSettings().getAllowFileAccess());
    }

    private static Uri invite(String site) {
        String o = "{\"site\":\"" + site + "\",\"id\":\"ABCDEFGH\",\"key\":\"22222222222222222222222222222222\"}";
        return Uri.parse("tomamuski://share?c=" + Uri.encode(Base64.encodeToString(o.getBytes(), Base64.NO_WRAP)));
    }

    @Test
    public void trustsOnlyPlainSecureAddresses() {
        assertEquals("ski.example.workers.dev", Invite.of(invite("https://ski.example.workers.dev")).host);
        assertEquals("ski.example.com", Invite.of(invite("https://SKI.example.com/")).host);
        for (String bad : new String[] {"http://ski.example.com", "https://ski.example.com:8443", "https://me@ski.example.com", "https://ski.example.com/x", "https://ski.example.com?a=1", "https://ski.example.com#a", "https://127.0.0.1", "https://localhost", "javascript:alert(1)", "https://a b.com", ""}) assertNull(bad, Invite.of(invite(bad)));
        for (String bad : new String[] {"tomamuski://share", "tomamuski://share?c=%%%", "tomamuski://share?c=e30", "https://share?c=e30", "tomamuski:share"}) assertNull(bad, Invite.of(Uri.parse(bad)));
        assertTrue(Invite.of(invite("https://sk\u0456.example.com")).host.startsWith("xn--")); // a look-alike letter
    }

    @Test
    public void aLinkIsOnlyAQuestion() throws InterruptedException {
        Intent link = new Intent(Intent.ACTION_VIEW, invite("https://ski.example.invalid")).setPackage(app.getPackageName());
        assertEquals(1, app.getPackageManager().queryIntentActivities(link, 0).size());
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        MainActivity.Bridge b = c.get().new Bridge();
        assertTrue(b.share(), b.share().contains("\"linked\":\"\",\"asking\":\"\""));
        c.newIntent(link);
        assertTrue(b.share(), b.share().contains("\"asking\":\"ski.example.invalid\""));
        assertFalse(b.share().contains("2222"));
        assertFalse(Invite.share(app).linked());
        b.linkAnswer(false);
        assertTrue(b.share().contains("\"linked\":\"\",\"asking\":\"\""));
        c.newIntent(link);
        b.linkAnswer(true);
        shadowOf(Looper.getMainLooper()).idle();
        for (int i = 0; i < 100 && !Invite.share(app).linked(); i++) Thread.sleep(20);
        assertTrue(b.share(), b.share().contains("\"linked\":\"ski.example.invalid\""));
        assertFalse(Invite.share(app).sharing());
        assertFalse(b.share().contains("2222"));
        c.newIntent(new Intent(Intent.ACTION_VIEW, Uri.parse("tomamuski://share?c=e30")));
        assertTrue(b.share().contains("\"odd\":true"));
        c.pause().stop().destroy();
    }

    private static Uri open(String site, String hash) {
        return Uri.parse("tomamuski://open?c=" + Uri.encode(Base64.encodeToString(("{\"site\":\"" + site + "\",\"hash\":\"" + hash + "\"}").getBytes(), Base64.NO_WRAP)));
    }

    @Test
    public void readsInvitationsAlsoWhenPasted() {
        Invite i = Invite.of(open("https://ski.example.com", "ABCDE23456"));
        assertEquals("ski.example.com ABCDE23456 null", i.host + " " + i.hash + " " + i.key);
        assertEquals("move=ABC", Invite.of(open("https://ski.example.com", "move=ABC")).hash);
        for (String bad : new String[] {"a b", "a\\u0027);x(\\u0027", "<b>", "a/b"}) assertNull(bad, Invite.of(open("https://ski.example.com", bad)));
        assertEquals("ABCDE23456", Invite.pasted("\u4e00\u8d77\u6ed1\u96ea https://ski.example.com/#ABCDE23456\u3002\u5feb\u4f86").hash);
        assertEquals("", Invite.pasted("https://ski.example.com").hash);
        for (String bad : new String[] {null, "", "hello", "http://ski.example.com/#ABC", "https://ski.example.com/x#ABC", "https://10.0.0.1/#ABC"}) assertNull(bad, Invite.pasted(bad));
    }

    @Test
    public void theGroupsPageGetsNoWayIn() {
        ActivityController<MainActivity> c = Robolectric.buildActivity(MainActivity.class).setup();
        android.widget.FrameLayout root = new android.widget.FrameLayout(c.get());
        int[] heard = new int[2];
        Group g = new Group(c.get(), root, new Group.Ears() {
            @Override
            public void changed() {
            }

            @Override
            public void connect(Invite i) {
                heard[0]++;
            }

            @Override
            public void ski() {
                heard[1]++;
            }
        });
        g.show(50);
        assertNull(g.view()); // no page before the owner agreed to one
        g.join("ski.example.com", "ABCDE23456");
        assertEquals("https://ski.example.com/#ABCDE23456", shadowOf(g.view()).getLastLoadedUrl());
        assertNull(shadowOf(g.view()).getJavascriptInterface("Phone"));
        assertFalse(g.view().getSettings().getAllowFileAccess());
        assertTrue(g.view().getSettings().getUserAgentString().contains("TomamuSki/"));
        assertFalse(g.go(Uri.parse("https://ski.example.com/demo.html"), true, true));
        for (String bad : new String[] {"http://ski.example.com/", "https://ski.example.com:444/", "https://other.example.com/", "file:///data/x", "content://x/y", "intent://x#Intent;end", "javascript:1"}) assertTrue(bad, g.go(Uri.parse(bad), true, false));
        shadowOf(app).clearNextStartedActivities();
        g.go(Uri.parse("https://other.example.com/"), true, false); // by itself: nowhere
        assertNull(shadowOf(app).getNextStartedActivity());
        g.go(Uri.parse("https://other.example.com/"), true, true); // pressed: in the browser
        assertEquals("https://other.example.com/", shadowOf(app).getNextStartedActivity().getDataString());
        g.go(invite("https://other.example.com"), true, false); // another group's key
        assertEquals(0, heard[0]);
        g.go(invite("https://ski.example.com"), false, false); // from a frame inside
        assertEquals(0, heard[0]);
        g.go(invite("https://ski.example.com"), true, false);
        g.go(Uri.parse("tomamuski://ski"), true, false);
        assertEquals(1, heard[0]);
        assertEquals(1, heard[1]);
        assertEquals(404, g.new Pages().shouldInterceptRequest(g.view(), new Ask("https://other.example.com/x.js")).getStatusCode());
        assertNull(g.new Pages().shouldInterceptRequest(g.view(), new Ask("https://ski.example.com/app.js")));
        g.forget();
        assertEquals("", g.host());
        assertNull(g.view());
        c.pause().stop().destroy();
    }

    private static final class Ask implements android.webkit.WebResourceRequest {
        private final Uri url;

        Ask(String url) {
            this.url = Uri.parse(url);
        }

        @Override
        public Uri getUrl() {
            return url;
        }

        @Override
        public boolean isForMainFrame() {
            return false;
        }

        @Override
        public boolean isRedirect() {
            return false;
        }

        @Override
        public boolean hasGesture() {
            return false;
        }

        @Override
        public String getMethod() {
            return "GET";
        }

        @Override
        public java.util.Map<String, String> getRequestHeaders() {
            return java.util.Map.of();
        }
    }

    @Test
    public void theNotificationSaysWhenThePositionIsShared() {
        shadowOf(app).grantPermissions(Manifest.permission.ACCESS_FINE_LOCATION);
        SkiService.start(app);
        Invite.share(app).link("https://ski.example.invalid", "ABCDEFGH", "22222222222222222222222222222222");
        Invite.share(app).on(SkiService.recording(app), System.currentTimeMillis());
        ServiceController<SkiService> s = Robolectric.buildService(SkiService.class, shadowOf(app).getNextStartedService()).create().startCommand(0, 1);
        String text = shadowOf(s.get()).getLastForegroundNotification().extras.getString("android.text");
        assertEquals(app.getString(R.string.note_share), text);
        s.destroy();
        Invite.share(app).unlink(null);
        SkiService.stop(app);
    }
}
