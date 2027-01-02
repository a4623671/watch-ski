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

/** The link from the group's page: tomamuski://share?c=... Any page can open one, so it is only ever a question. */
final class Invite {
    final String host;
    final String id;
    final String key;

    private Invite(String host, String id, String key) {
        this.host = host;
        this.id = id;
        this.key = key;
    }

    /** null when it is not such a link, or not one to trust with a position. */
    static Invite of(Uri link) {
        if (link == null || !"tomamuski".equals(link.getScheme()) || !"share".equals(link.getHost())) return null;
        try {
            String c = link.getQueryParameter("c");
            if (c == null || c.length() > 2000) return null;
            JSONObject o = new JSONObject(new String(Base64.decode(c, Base64.DEFAULT), StandardCharsets.UTF_8));
            Uri site = Uri.parse(o.getString("site"));
            String id = o.getString("id");
            String key = o.getString("key");
            String path = site.getPath() == null ? "" : site.getPath();
            if (!"https".equals(site.getScheme()) || site.getHost() == null || site.getUserInfo() != null || site.getPort() != -1 || site.getQuery() != null || site.getFragment() != null || !(path.isEmpty() || path.equals("/"))) return null;
            String host = IDN.toASCII(site.getHost()).toLowerCase(Locale.ROOT); // a name in look-alike letters shows as what it is
            if (!host.matches("([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+[a-z][a-z0-9-]*[a-z0-9]") || !id.matches("[2-9A-Z]{8}") || !key.matches("[2-9A-Z]{32}")) return null;
            return new Invite(host, id, key);
        } catch (JSONException | IllegalArgumentException | UnsupportedOperationException e) {
            return null;
        }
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
