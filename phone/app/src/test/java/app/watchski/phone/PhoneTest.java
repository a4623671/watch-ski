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
import android.os.Looper;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;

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
}
