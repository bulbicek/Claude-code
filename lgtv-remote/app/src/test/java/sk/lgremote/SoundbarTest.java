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

    // ---------- limit vysielaca ----------

    /**
     * Vysielac v Xiaomi telefonoch zvladne najviac 4096 period nosnej naraz.
     * Kazdy Panasonic ramec — aj ten najdlhsi mozny — sa musi zmestit pri
     * oboch nosnych, ktore pre neho pripadaju do uvahy.
     */
    @Test
    public void kazdyRamecSaZmestiDoVysielaca() {
        int[] subdevices = {0x00, 0x14, 0x1C, 0xFF};
        for (int carrier : new int[] {36000, 38000}) {
            for (int s : subdevices) {
                for (int f = 0; f < 256; f++) {
                    int n = IrSender.carrierPeriods(carrier, Kaseikyo.buildPattern(0xA0, s, f));
                    org.junit.Assert.assertTrue(
                            String.format("ramec A0 %02X %02X na %d Hz ma %d period", s, f, carrier, n),
                            n <= IrSender.MAX_PERIODS);
                }
            }
        }
    }

    @Test
    public void lgRamecSaZmestiTiez() {
        int n = IrSender.carrierPeriods(38000, IrSender.buildPattern(0x20DF10EFL));
        org.junit.Assert.assertTrue("LG ramec ma " + n + " period", n <= IrSender.MAX_PERIODS);
    }

    /**
     * Toto bola chyba: dva ramce s medzerou v jednom vzore. Ovladac ich
     * odmietne, Android to zamlci a z telefonu nevyjde nic.
     */
    @Test
    public void dvaRamceSMedzerouSaNezmestia() {
        int[] ramec = Kaseikyo.buildPattern(0xA0, 0x00, 0x3D);
        int[] dva = new int[ramec.length * 2 + 1];
        System.arraycopy(ramec, 0, dva, 0, ramec.length);
        dva[ramec.length] = 74736;
        System.arraycopy(ramec, 0, dva, ramec.length + 1, ramec.length);
        org.junit.Assert.assertTrue(IrSender.carrierPeriods(36000, dva) > IrSender.MAX_PERIODS);
    }

    @Test
    public void periodySaPocitajuAkoVOvladaci() {
        assertEquals(38, IrSender.carrierPeriods(38000, new int[] {1000}));
        assertEquals(36, IrSender.carrierPeriods(36000, new int[] {1000}));
        assertEquals(76, IrSender.carrierPeriods(38000, new int[] {1000, 1000}));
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
