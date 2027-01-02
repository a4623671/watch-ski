package app.watchski.phone;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Locale;

/** One text file a day with what the phone measured, a line a second. Kept in the app's own folder; see Share for what the owner may send from it. */
public final class LogBook {
    private final File dir;

    public LogBook(File filesDir) {
        dir = new File(filesDir, "days");
    }

    private File file(String day) {
        if (day == null || !day.matches("\\d{4}-\\d{2}-\\d{2}")) throw new IllegalArgumentException("day");
        return new File(dir, day + ".csv");
    }

    /** t ms, lat, lon, accuracy m, altitude m, speed m/s, pressure hPa; null where there is nothing. */
    public static String line(long t, Double lat, Double lon, Float accuracy, Double altitude, Float speed, Float pressure) {
        return t + "," + num(lat, 6) + "," + num(lon, 6) + "," + num(accuracy, 1) + "," + num(altitude, 1) + "," + num(speed, 2) + "," + num(pressure, 2);
    }

    private static String num(Number v, int digits) {
        if (v == null || Double.isNaN(v.doubleValue()) || Double.isInfinite(v.doubleValue())) return "";
        return String.format(Locale.ROOT, "%." + digits + "f", v.doubleValue());
    }

    public synchronized void add(String day, String line) throws IOException {
        File f = file(day);
        if (!dir.isDirectory() && !dir.mkdirs() && !dir.isDirectory()) throw new IOException("no folder");
        try (FileOutputStream out = new FileOutputStream(f, true)) {
            out.write((line + "\n").getBytes(StandardCharsets.US_ASCII));
        }
    }

    /** Everything after the first "from" bytes. */
    public synchronized String read(String day, long from) {
        File f = file(day);
        if (!f.isFile() || from < 0 || from >= f.length()) return "";
        try (RandomAccessFile in = new RandomAccessFile(f, "r")) {
            in.seek(from);
            byte[] all = new byte[(int) (in.length() - from)];
            in.readFully(all);
            return new String(all, StandardCharsets.US_ASCII);
        } catch (IOException e) {
            return "";
        }
    }

    public synchronized long size(String day) {
        return file(day).length();
    }

    /** True for a line as written above, with a time and a position. */
    static boolean isLine(String s) {
        return s.matches("\\d{12,14},-?\\d{1,3}\\.\\d+,-?\\d{1,3}\\.\\d+,[-0-9.]*,[-0-9.]*,[-0-9.]*,[-0-9.]*");
    }

    public synchronized boolean remove(String day) {
        return file(day).delete();
    }

    /** As JSON: [{"day":"2027-01-20","size":123}] */
    public synchronized String list() {
        String[] names = dir.list((d, n) -> n.matches("\\d{4}-\\d{2}-\\d{2}\\.csv"));
        StringBuilder out = new StringBuilder("[");
        if (names != null) {
            Arrays.sort(names);
            for (String n : names) {
                if (out.length() > 1) out.append(',');
                out.append("{\"day\":\"").append(n, 0, 10).append("\",\"size\":").append(new File(dir, n).length()).append('}');
            }
        }
        return out.append(']').toString();
    }
}
