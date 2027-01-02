package app.watchski.phone;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.After;
import org.junit.Before;
import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

import java.io.DataInputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** The sharing against a small stand-in for the group's page. The days and keys are made up. */
public class ShareTest {
    private static final String DAY = "2027-01-20";
    private static final long T = 1_800_407_000_000L; // 9:43 at the resort
    private static final long END = T + 10 * 3600_000L;
    @Rule
    public TemporaryFolder dir = new TemporaryFolder();
    private final Map<String, String> kept = new HashMap<>();
    private final Page page = new Page();
    private LogBook book;
    private Share share;

    /** Answers as the page would, and remembers what it was told. */
    private static final class Page extends Thread {
        final List<String> heard = new ArrayList<>();
        final List<Long> rows = new ArrayList<>();
        ServerSocket door;
        volatile int answer = 200;
        volatile boolean on;
        volatile boolean lose;

        @Override
        public void run() {
            while (true) {
                try (Socket s = door.accept()) {
                    DataInputStream in = new DataInputStream(s.getInputStream());
                    StringBuilder head = new StringBuilder();
                    while (head.indexOf("\r\n\r\n") < 0) head.append((char) in.readUnsignedByte());
                    String h = head.toString();
                    byte[] b = new byte[Integer.parseInt(h.replaceAll("(?is).*content-length: (\\d+).*", "$1"))];
                    in.readFully(b);
                    String body = new String(b, StandardCharsets.UTF_8);
                    String say = h.contains("Bearer ABCDEFGH.K") ? body : "no key";
                    heard.add(h.substring(0, h.indexOf(" HTTP")) + " " + (say.contains("rows") ? "rows" : say));
                    if (answer == 200 && h.startsWith("PUT")) on = body.contains("\"on\":true");
                    if (answer == 200 && h.startsWith("POST")) for (String r : body.split("\"")[3].split("\\\\n")) rows.add(Long.parseLong(r.split(",")[0]));
                    if (lose) continue; // it has them, but the phone never hears so
                    String a = "{\"share\":{\"on\":" + on + ",\"until\":" + (on ? END : 0) + "},\"last\":1}";
                    s.getOutputStream().write(("HTTP/1.1 " + answer + " x\r\nContent-Length: " + a.length() + "\r\nConnection: close\r\n\r\n" + a).getBytes(StandardCharsets.UTF_8));
                } catch (IOException e) {
                    if (door.isClosed()) return;
                }
            }
        }
    }

    @Before
    public void setUp() throws IOException {
        page.door = new ServerSocket(0, 9, InetAddress.getByName("127.0.0.1"));
        page.start();
        book = new LogBook(dir.getRoot());
        share = new Share(new Share.Store() {
            @Override
            public String get(String k) {
                return kept.get(k);
            }

            @Override
            public void put(String... kv) {
                for (int i = 0; i < kv.length; i += 2) if (kv[i + 1] == null) kept.remove(kv[i]); else kept.put(kv[i], kv[i + 1]);
            }
        }, book, 2000);
    }

    @After
    public void tearDown() throws IOException {
        page.door.close();
    }

    private void link() {
        share.link("http://127.0.0.1:" + page.door.getLocalPort(), "ABCDEFGH", "K");
    }

    private void log(int from, int to) throws IOException {
        StringBuilder s = new StringBuilder();
        for (int i = from; i < to; i++) s.append(i > from ? "\n" : "").append(LogBook.line(T + i * 1000L, 43.07, 142.62, 5f, 700.0, 8f, null));
        book.add(DAY, s.toString());
    }

    private long at(int second) {
        return T + second * 1000L;
    }

    /** Rounds as long as there is something to do at once. */
    private long steps(long now) {
        for (int i = 0; i < 30; i++) {
            long r = share.step(now, 63);
            if (r != 0) return r;
        }
        throw new AssertionError("never rests");
    }

    @Test
    public void saysNothingBeforeTheYes() throws IOException {
        log(0, 50);
        assertEquals(-1, share.step(at(50), 63));
        share.on(DAY, at(50)); // not linked: nothing to switch on
        assertFalse(share.sharing());
        link();
        assertEquals(-1, share.step(at(50), 63));
        assertTrue(page.heard.isEmpty());
    }

    @Test
    public void sendsOnlyFromTheYesToTheStop() throws IOException {
        link();
        log(0, 100);
        share.on(DAY, at(100));
        log(100, 200);
        assertEquals(Share.EVERY, steps(at(200)));
        assertEquals(END, share.until());
        assertEquals("PUT /api/share {\"on\":true,\"from\":" + at(100) + "}", page.heard.get(0));
        log(200, 215);
        share.off(at(215), false);
        log(215, 300);
        assertEquals(-1, steps(at(300)));
        assertEquals("PUT /api/share {\"on\":false,\"from\":" + at(215) + "}", page.heard.get(page.heard.size() - 1));
        assertEquals(100, page.rows.size());
        assertEquals(at(100), (long) page.rows.get(0));
        assertEquals(-1, share.step(at(400), 63));
    }

    @Test
    public void waitsForSignalAndLosesNothing() throws IOException {
        link();
        share.on(DAY, at(0));
        page.answer = 503;
        log(0, 4000);
        assertEquals(15_000, share.step(at(4000), 63));
        assertEquals(30_000, share.step(at(4000), 63));
        assertEquals(60_000, share.step(at(4000), 63));
        assertEquals(60_000, share.step(at(4000), 63));
        page.answer = 200;
        assertEquals(0, share.step(at(4000), 63));
        page.lose = true;
        assertEquals(15_000, share.step(at(4000), 63));
        page.lose = false;
        share.off(at(4000), true); // the day is over, what was measured may still go
        assertEquals(-1, steps(at(5000)));
        assertEquals(3000 + 4000, page.rows.size()); // the first piece came twice, which the page sorts out
        assertEquals(4000, page.rows.stream().distinct().count());
        assertFalse(page.on);
    }

    @Test
    public void stopsWhenThePageSaysSo() throws IOException {
        link();
        share.on(DAY, at(0));
        log(0, 20);
        steps(at(20));
        page.on = false;
        log(20, 40);
        assertEquals(-1, steps(at(40)));
        assertEquals("stopped", share.note());
        share.on(DAY, at(40));
        page.answer = 409;
        assertEquals(-1, steps(at(41)));
        assertEquals("late", share.note());
        assertTrue(share.linked());
        share.on(DAY, at(42));
        page.answer = 429;
        assertEquals(600_000, share.step(at(43), 63));
        page.answer = 401;
        assertEquals(-1, share.step(at(44), 63));
        assertEquals("gone", share.note());
        assertFalse(share.linked());
        assertFalse(kept.containsKey("key"));
    }

    @Test
    public void endsInTheEveningByItself() throws IOException {
        link();
        share.on(DAY, at(0));
        log(0, 20);
        steps(at(20));
        log(20, 30);
        book.add(DAY, LogBook.line(END + 5000, 43.07, 142.62, 5f, 700.0, 8f, null));
        assertEquals(-1, steps(END + 6000));
        assertEquals("over", share.note());
        assertEquals(30, page.rows.size());
    }

    @Test
    public void anotherDayIsAskedForAnew() {
        link();
        page.answer = 503;
        share.on(DAY, at(0));
        share.step(at(1), 63);
        page.answer = 200;
        int n = page.heard.size();
        assertEquals(-1, share.step(at(0) + 24 * 3600_000L, 63));
        assertFalse(share.sharing());
        assertEquals(n, page.heard.size());
    }
}
