package sk.lgremote;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import android.app.Activity;

import org.junit.Test;
import org.junit.runner.RunWith;
import org.robolectric.Robolectric;
import org.robolectric.RobolectricTestRunner;
import org.robolectric.annotation.Config;

/** Skener kodov soundbaru: vytvorenie obrazovky a citanie zadaneho kodu. */
@RunWith(RobolectricTestRunner.class)
@Config(sdk = 33)
public class ScannerTest {

    @Test
    public void obrazovkaSkeneraSaVytvoriAJdeZastavit() {
        Activity a = Robolectric.buildActivity(KaseikyoScannerActivity.class)
                .setup().pause().get();
        assertNotNull(a);
    }

    @Test
    public void kodSaPreciatVRoznychTvaroch() {
        assertArrayEquals(new int[] {0xA0, 0x00, 0x3D}, KaseikyoScannerActivity.parse("A0 00 3D"));
        assertArrayEquals(new int[] {0xA0, 0x00, 0x3D}, KaseikyoScannerActivity.parse("a0,0,3d"));
        assertArrayEquals(new int[] {0xA0, 0x1C, 0xA0}, KaseikyoScannerActivity.parse("  a0 1c a0 "));
    }

    @Test
    public void zlyKodSaOdmietne() {
        assertNull(KaseikyoScannerActivity.parse("A0 00"));
        assertNull(KaseikyoScannerActivity.parse("A0 00 3D 11"));
        assertNull(KaseikyoScannerActivity.parse("A0 00 ZZ"));
        assertNull(KaseikyoScannerActivity.parse("A0 00 1FF"));
        assertNull(KaseikyoScannerActivity.parse(""));
    }
}
