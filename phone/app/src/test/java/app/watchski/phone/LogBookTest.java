package app.watchski.phone;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertThrows;
import static org.junit.Assert.assertTrue;

import org.junit.Rule;
import org.junit.Test;
import org.junit.rules.TemporaryFolder;

public class LogBookTest {
    @Rule public TemporaryFolder folder = new TemporaryFolder();

    @Test
    public void writesReadsOnAndDeletes() throws Exception {
        LogBook b = new LogBook(folder.getRoot());
        assertEquals("[]", b.list());
        String one = LogBook.line(1000, 43.0654321, 142.62, 4.26f, 612.34, 7.891f, 940.126f);
        assertEquals("1000,43.065432,142.620000,4.3,612.3,7.89,940.13", one);
        b.add("2027-01-20", one);
        int size = b.read("2027-01-20", 0).length();
        b.add("2027-01-20", LogBook.line(2000, null, null, null, null, null, 940f));
        assertEquals("2000,,,,,,940.00\n", b.read("2027-01-20", size));
        assertTrue(b.list().contains("\"day\":\"2027-01-20\",\"size\":" + (size + 17)));
        assertEquals("", b.read("2027-01-20", 9999));
        assertTrue(b.remove("2027-01-20"));
        assertEquals("[]", b.list());
    }

    @Test
    public void takesNoOtherFileNames() {
        LogBook b = new LogBook(folder.getRoot());
        assertThrows(IllegalArgumentException.class, () -> b.read("../shared_prefs/ski", 0));
        assertThrows(IllegalArgumentException.class, () -> b.remove(""));
    }
}
