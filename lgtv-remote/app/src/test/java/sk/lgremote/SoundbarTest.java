package sk.lgremote;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;

import org.junit.Test;

/**
 * Soundbar Panasonic: vyber frekvencie, opakovanie ramca a zhoda
 * so zaznamom zo skutocneho prijimaca.
 */
public class SoundbarTest {

    // ---------- zhoda so skutocnym zaznamom ----------

    /**
     * Tasmota zachytila soundbar Panasonic skutocnym prijimacom a zapisala
     * 48-bitove cislo, ktore sa vysiela od najvyssieho bitu. Signal z neho
     * pocitame tu, uplne inou cestou nez appka — a musi vyjst rovnaky.
     */
    private static int[] zTasmoty(long data) {
        int[] p = new int[99];
        int i = 0;
        p[i++] = 3456;
        p[i++] = 1728;
        for (int bit = 47; bit >= 0; bit--) {
            p[i++] = 432;
            p[i++] = ((data >> bit) & 1L) == 1L ? 1296 : 432;
        }
        p[i] = 432;
        return p;
    }

    @Test
    public void napajanieSediSoZaznamom() {
        assertArrayEquals(zTasmoty(0x40040500BCB9L), Kaseikyo.buildPattern(0xA0, 0x00, 0x3D));
    }

    @Test
    public void hlasitostSediSoZaznamom() {
        assertArrayEquals(zTasmoty(0x400405000401L), Kaseikyo.buildPattern(0xA0, 0x00, 0x20));
        assertArrayEquals(zTasmoty(0x400405008481L), Kaseikyo.buildPattern(0xA0, 0x00, 0x21));
    }

    @Test
    public void stlmenieSediSoZaznamom() {
        assertArrayEquals(zTasmoty(0x400405004C49L), Kaseikyo.buildPattern(0xA0, 0x00, 0x32));
    }

    @Test
    public void bluetoothSediSoZaznamom() {
        assertArrayEquals(zTasmoty(0x400405380538L), Kaseikyo.buildPattern(0xA0, 0x1C, 0xA0));
    }

    @Test
    public void prepnutieZdrojaSediSoZaznamom() {
        assertArrayEquals(zTasmoty(0x400405006164L), Kaseikyo.buildPattern(0xA0, 0x00, 0x86));
    }

    // ---------- opakovanie ramca ----------

    @Test
    public void stlacenieObsahujeRamecDvakratSMedzerou() {
        int[] ramec = Kaseikyo.buildPattern(0xA0, 0x00, 0x3D);
        int[] stlacenie = Kaseikyo.buildPress(0xA0, 0x00, 0x3D, 2);

        assertEquals("dva ramce a medzera", ramec.length * 2 + 1, stlacenie.length);
        int[] prvy = new int[ramec.length];
        int[] druhy = new int[ramec.length];
        System.arraycopy(stlacenie, 0, prvy, 0, ramec.length);
        System.arraycopy(stlacenie, ramec.length + 1, druhy, 0, ramec.length);
        assertArrayEquals("prvy ramec", ramec, prvy);
        assertEquals("medzera medzi ramcami", Kaseikyo.REPEAT_GAP, stlacenie[ramec.length]);
        assertArrayEquals("druhy ramec", ramec, druhy);
    }

    @Test
    public void jedenRamecJeObycajnyVzor() {
        assertArrayEquals(Kaseikyo.buildPattern(0xA0, 0x00, 0x20),
                Kaseikyo.buildPress(0xA0, 0x00, 0x20, 1));
    }

    @Test
    public void stlacenieSaZmestiDoLimituAndroidu() {
        // ConsumerIrManager odmietne vzor dlhsi nez dve sekundy.
        long spolu = 0;
        for (int v : Kaseikyo.buildPress(0xA0, 0x1C, 0xA0, 2)) {
            spolu += v;
        }
        org.junit.Assert.assertTrue("stlacenie trva " + spolu + " µs", spolu < 2_000_000);
        // stridanie zapnute/vypnute sa nesmie rozbit: neparny pocet, konci impulzom
        assertEquals(1, Kaseikyo.buildPress(0xA0, 0x1C, 0xA0, 2).length % 2);
    }

    // ---------- vyber frekvencie ----------

    @Test
    public void podporovanaFrekvenciaSaPouzijeBezZmeny() {
        assertEquals(37000, IrSender.chooseCarrier(37000, new int[][] {{30000, 60000}}));
    }

    @Test
    public void ked37kHzTelefonNevieZoberieNajblizsiu() {
        // presne situacia, ked telefon vie len 38 kHz
        assertEquals(38000, IrSender.chooseCarrier(37000, new int[][] {{38000, 38000}}));
        assertEquals(36000, IrSender.chooseCarrier(37000, new int[][] {{30000, 36000}}));
        assertEquals(38000, IrSender.chooseCarrier(37000,
                new int[][] {{20000, 30000}, {38000, 56000}}));
    }

    @Test
    public void bezUdajovSaNechaPozadovana() {
        assertEquals(37000, IrSender.chooseCarrier(37000, new int[0][]));
        assertEquals(37000, IrSender.chooseCarrier(37000, null));
    }
}
