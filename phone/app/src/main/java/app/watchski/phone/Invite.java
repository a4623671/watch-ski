package app.watchski.phone;

import android.content.Context;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;

import org.json.JSONException;
import org.json.JSONObject;

import java.net.IDN;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * A link to the group's page. tomamuski://share?c=... connects the sending, tomamuski://open?c=... opens the page in the app,
 * and an invite link can be pasted. Any page can open such links, so from outside they are only ever a question.
 */
final class Invite {
    final String host;
    final String id; // null for a page that is only to be opened
    final String key;
    final String hash; // what follows the page's address: an invite code, for example

    private Invite(String host, String id, String key, String hash) {
        this.host = host;
        this.id = id;
        this.key = key;
        this.hash = hash;
    }

    /** null when it is not such a link, or not one to trust with a position. */
    static Invite of(Uri link) {
        if (link == null || !"tomamuski".equals(link.getScheme()) || !("share".equals(link.getHost()) || "open".equals(link.getHost()))) return null;
        try {
            String c = link.getQueryParameter("c");
            if (c == null || c.length() > 2000) return null;
            JSONObject o = new JSONObject(new String(Base64.decode(c, Base64.DEFAULT), StandardCharsets.UTF_8));
            Uri site = Uri.parse(o.getString("site"));
            String host = hostOf(site);
            if (host == null || site.getFragment() != null) return null;
            if ("open".equals(link.getHost())) {
                String hash = o.optString("hash");
                return hash.matches(HASH) ? new Invite(host, null, null, hash) : null;
            }
            String id = o.getString("id");
            String key = o.getString("key");
            return id.matches("[2-9A-Z]{8}") && key.matches("[2-9A-Z]{32}") ? new Invite(host, id, key, "") : null;
        } catch (JSONException | IllegalArgumentException | UnsupportedOperationException e) {
            return null;
        }
    }

    /** An invite link as it was pasted, perhaps with a greeting around it. */
    static Invite pasted(String text) {
        Matcher m = Pattern.compile("https://[^\\s<>\"\u3000-\u303f\uff00-\uffef]+").matcher(text == null ? "" : text);
        if (!m.find()) return null;
        try {
            Uri u = Uri.parse(m.group());
            String host = hostOf(u);
            String hash = u.getFragment() == null ? "" : u.getFragment();
            return host != null && hash.matches(HASH) ? new Invite(host, null, null, hash) : null;
        } catch (IllegalArgumentException | UnsupportedOperationException e) {
            return null;
        }
    }

    private static final String HASH = "[A-Za-z0-9=-]{0,64}";

    private static String hostOf(Uri site) {
        String path = site.getPath() == null ? "" : site.getPath();
        if (!"https".equals(site.getScheme()) || site.getHost() == null || site.getUserInfo() != null || site.getPort() != -1 || site.getQuery() != null || !(path.isEmpty() || path.equals("/"))) return null;
        String host = IDN.toASCII(site.getHost()).toLowerCase(Locale.ROOT); // a name in look-alike letters shows as what it is
        return host.matches("([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z][a-z0-9-]*[a-z0-9]") ? host : null;
    }

    /** The one Share of the app, kept in its private settings. */
    private static Share share;

    static synchronized Share share(Context c) {
        if (share == null) {
            SharedPreferences p = c.getApplicationContext().getSharedPreferences("share", Context.MODE_PRIVATE);
            share = new Share(new Share.Store() {
                @Override
                public String get(String key) {
                    return p.getString(key, null);
                }

                @Override
                public void put(String... kv) {
                    SharedPreferences.Editor e = p.edit();
                    for (int i = 0; i < kv.length; i += 2) if (kv[i + 1] == null) e.remove(kv[i]); else e.putString(kv[i], kv[i + 1]);
                    e.apply();
                }
            }, new LogBook(c.getFilesDir()), 10_000);
        }
        return share;
    }

    /** For tests: the next one reads the settings again. */
    static synchronized void forget() {
        share = null;
    }
}
