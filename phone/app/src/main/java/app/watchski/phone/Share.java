package app.watchski.phone;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.locks.ReentrantLock;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Sends the day file to the group's page while its owner shares. The file is the waiting list: how far it was
 * sent is moved on only after the page said yes, so a place without signal costs nothing.
 * Nothing leaves the phone before the owner said where to and switched it on that day.
 */
public final class Share {
    /** Where the state is kept. null takes a value away. */
    public interface Store {
        String get(String key);

        void put(String... keysAndValues);
    }

    static final long EVERY = 15_000;
    static final int LINES = 3000;
    private static final long[] AGAIN = {15_000, 30_000, 60_000};
    private static final String SITE = "site", ID = "id", KEY = "key", ON = "on", FROM = "from", DAY = "day", SENT = "sent", UNTIL = "until", TRIED = "tried", OFF = "off", REST = "rest", LAST = "last", NOTE = "note";

    private final Store store;
    private final LogBook book;
    private final int patience;
    private final ReentrantLock line = new ReentrantLock(); // one call at a time, in order
    private long turn; // goes up with every press, so that a late answer to an older press changes nothing
    private int failed;

    public Share(Store store, LogBook book, int patienceMs) {
        this.store = store;
        this.book = book;
        patience = patienceMs;
    }

    // ---- what the owner presses

    public synchronized void link(String site, String id, String key) {
        turn++;
        failed = 0;
        store.put(SITE, site, ID, id, KEY, key, ON, null, FROM, null, DAY, null, SENT, null, UNTIL, null, TRIED, null, OFF, null, REST, null, LAST, null, NOTE, null);
    }

    public synchronized void unlink(String note) {
        link(null, null, null);
        store.put(NOTE, note);
    }

    /** From now on, and only what is measured from now on. */
    public synchronized void on(String day, long now) {
        if (!linked()) return;
        turn++;
        failed = 0;
        store.put(ON, "1", FROM, "" + now, DAY, day, SENT, "" + book.size(day), UNTIL, null, TRIED, null, OFF, null, REST, null, LAST, null, NOTE, null);
    }

    /** rest: the day is over, what was measured until now may still go; otherwise nothing more is sent. */
    public synchronized void off(long now, boolean rest) {
        if (!sharing()) return;
        turn++;
        failed = 0;
        boolean told = store.get(TRIED) != null || rest;
        store.put(ON, null, OFF, told ? "" + now : null, REST, rest ? "1" : null);
    }

    public synchronized boolean linked() {
        return store.get(SITE) != null;
    }

    public synchronized boolean sharing() {
        return store.get(ON) != null;
    }

    /** Something still has to be said to the page. */
    public synchronized boolean waiting() {
        return linked() && (sharing() || store.get(OFF) != null);
    }

    public synchronized String site() {
        return store.get(SITE);
    }

    public synchronized String id() {
        return store.get(ID);
    }

    public synchronized long until() {
        return number(UNTIL);
    }

    public synchronized String note() {
        return store.get(NOTE) == null ? "" : store.get(NOTE);
    }

    public synchronized long last() {
        return number(LAST);
    }

    /** The day at the resort: sharing is for one of its days. */
    private static long dayThere(long t) {
        return Math.floorDiv(t + 9 * 3600_000L, 24 * 3600_000L);
    }

    private long number(String key) {
        String v = store.get(key);
        return v == null ? 0 : Long.parseLong(v);
    }

    // ---- one round

    /** Says or sends the next thing. Returns after how long to come again, or -1 when there is nothing left to do. */
    public long step(long now, int battery) {
        line.lock();
        try {
            return round(now, battery);
        } finally {
            line.unlock();
        }
    }

    private long round(long now, int battery) {
        long mine;
        boolean on;
        boolean told;
        boolean rest;
        long until;
        String off;
        String from;
        synchronized (this) {
            if (!waiting()) return -1;
            mine = turn;
            on = sharing();
            until = number(UNTIL);
            told = until > 0;
            off = store.get(OFF);
            from = store.get(FROM);
            rest = store.get(REST) != null;
            if (on && !told) store.put(TRIED, "1");
        }
        if (!told && (on || rest)) {
            if (dayThere(Long.parseLong(from)) != dayThere(now)) { // it never got through that day, and a new day is asked for anew
                synchronized (this) {
                    return end(mine, "late");
                }
            }
            Answer a = call("PUT", "share", "{\"on\":true,\"from\":" + from + "}");
            synchronized (this) {
                if (a.code == 409) return end(mine, "late");
                if (a.code != 200) return refused(a, mine);
                long till = a.number("until");
                if (till <= 0) return end(mine, "late");
                if (mine == turn) store.put(UNTIL, "" + till);
            }
            failed = 0;
            return 0;
        }
        if (on || rest) {
            long limit = on ? until : Math.min(until, Long.parseLong(off));
            Piece p = piece(limit);
            boolean done = rest || now >= until; // what comes now is what was left over
            if (p.size > 0) {
                Answer a = p.rows.isEmpty() ? null : call("POST", "track", "{\"rows\":\"" + p.rows + "\",\"batt\":" + (battery >= 0 && battery <= 100 ? battery : null) + "}");
                synchronized (this) {
                    if (a != null && a.code != 200) return refused(a, mine);
                    if (mine != turn) return 0;
                    store.put(SENT, "" + (number(SENT) + p.size));
                    if (a != null) store.put(LAST, "" + now);
                    if (on && a != null && now < until && a.says("on", "false")) return end(mine, "stopped"); // switched off on the page
                }
                failed = 0;
                if (p.more) return 0;
            }
            if (on) {
                if (!done) return EVERY;
                synchronized (this) {
                    return end(mine, "over");
                }
            }
        }
        // everything that may go has gone: say that it is over
        Answer a = call("PUT", "share", "{\"on\":false,\"from\":" + off + "}");
        synchronized (this) {
            if (a.code != 200) return refused(a, mine);
            if (mine == turn) store.put(OFF, null, REST, null, TRIED, null, UNTIL, null);
        }
        failed = 0;
        return sharing() ? 0 : -1;
    }

    private long end(long mine, String note) {
        if (mine != turn) return 0;
        store.put(ON, null, OFF, null, REST, null, TRIED, null, UNTIL, null, NOTE, note);
        return -1;
    }

    private long refused(Answer a, long mine) {
        if (a.code == 401 && mine == turn) { // taken out of the group, or the group is over
            unlink("gone");
            return -1;
        }
        if (a.code == 429) return 600_000;
        return AGAIN[Math.min(failed++, AGAIN.length - 1)];
    }

    // ---- the lines that have not gone yet

    private static final class Piece {
        String rows = "";
        long size;
        boolean more;
    }

    private Piece piece(long limit) {
        String day;
        long sent;
        long since;
        synchronized (this) {
            day = store.get(DAY);
            sent = number(SENT);
            since = number(FROM);
            if (sent > book.size(day)) store.put(SENT, "" + (sent = 0)); // the day was deleted and begun again
        }
        Piece p = new Piece();
        String text = book.read(day, sent);
        StringBuilder out = new StringBuilder();
        int at = 0;
        int n = 0;
        while (true) {
            int nl = text.indexOf('\n', at);
            if (nl < 0) break; // a line that is still being written waits for the next round
            if (n == LINES) {
                p.more = true;
                break;
            }
            String row = text.substring(at, nl);
            at = nl + 1;
            if (!LogBook.isLine(row) || time(row) < since || time(row) > limit) continue;
            if (n++ > 0) out.append("\\n");
            out.append(row);
        }
        p.size = at;
        p.rows = out.toString();
        return p;
    }

    private static long time(String row) {
        return Long.parseLong(row.substring(0, row.indexOf(',')));
    }

    // ---- the line to the page

    static final class Answer {
        final int code;
        final String text;

        Answer(int code, String text) {
            this.code = code;
            this.text = text;
        }

        long number(String name) {
            Matcher m = Pattern.compile("\"" + name + "\":(\\d{1,15})").matcher(text);
            return m.find() ? Long.parseLong(m.group(1)) : 0;
        }

        boolean says(String name, String value) {
            return text.contains("\"" + name + "\":" + value);
        }
    }

    private Answer call(String method, String what, String body) {
        String site;
        String token;
        synchronized (this) {
            site = store.get(SITE);
            token = store.get(ID) + "." + store.get(KEY);
        }
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(site + "/api/" + what).openConnection();
            c.setInstanceFollowRedirects(false); // the key goes to this place and no other
            c.setConnectTimeout(patience);
            c.setReadTimeout(patience);
            c.setUseCaches(false);
            c.setRequestMethod(method);
            c.setRequestProperty("Authorization", "Bearer " + token);
            c.setRequestProperty("Content-Type", "application/json");
            byte[] out = body.getBytes(StandardCharsets.UTF_8);
            c.setDoOutput(true);
            c.setFixedLengthStreamingMode(out.length);
            c.getOutputStream().write(out);
            int code = c.getResponseCode();
            InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
            return new Answer(code, in == null ? "" : read(in));
        } catch (IOException | RuntimeException e) { // no signal, or not a page that answers
            return new Answer(0, "");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static String read(InputStream in) throws IOException {
        byte[] all = new byte[4096]; // the answers are a line long
        int n = 0;
        int k;
        while (n < all.length && (k = in.read(all, n, all.length - n)) > 0) n += k;
        in.close();
        return new String(all, 0, n, StandardCharsets.UTF_8);
    }
}
