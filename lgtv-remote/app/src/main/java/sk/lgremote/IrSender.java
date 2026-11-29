package sk.lgremote;

import android.content.Context;
import android.hardware.ConsumerIrManager;

/**
 * Posiela NEC ramce cez IR vysielac telefonu.
 *
 * NEC casovanie (mikrosekundy, nosna 38 kHz):
 *   uvod   9000 zapnute + 4500 vypnute
 *   bit 0   560 zapnute +  560 vypnute
 *   bit 1   560 zapnute + 1690 vypnute
 *   zaver   560 zapnute
 * Bity sa vysielaju od najvyssieho (bit 31) po najnizsi.
 */
public class IrSender {

    private static final int CARRIER_HZ = 38000;

    /**
     * Najviac period nosnej v jednom vysielani.
     *
     * Xiaomi telefony maju vysielac na linuxovom ovladaci ir-spi a ten
     * (jadra 4.19 az 5.15) ma buffer na 4096 period. Dlhsi vzor ovladac
     * odmietne — a Android tu chybu len zapise do systemoveho logu, appke
     * ohlasi uspech. Preto to kontrolujeme sami, s malou rezervou.
     */
    public static final int MAX_PERIODS = 4000;
    private static final int LG_PREFIX  = 0x20DF;

    private final ConsumerIrManager irManager;
    private final boolean hasEmitter;

    /** Co sa stalo pri poslednom odoslani — appka to ukazuje v diagnostike. */
    private volatile String lastResult = "zatiaľ nič neodoslané";

    public IrSender(Context context) {
        ConsumerIrManager m =
                (ConsumerIrManager) context.getSystemService(Context.CONSUMER_IR_SERVICE);
        this.irManager = m;
        this.hasEmitter = m != null && m.hasIrEmitter();
    }

    public boolean hasEmitter() {
        return hasEmitter;
    }

    /** Otoci poradie bitov v bajte (NEC posiela LSB ako prvy). */
    private static int reverseByte(int b) {
        int r = 0;
        for (int i = 0; i < 8; i++) {
            r = (r << 1) | ((b >> i) & 1);
        }
        return r & 0xFF;
    }

    /** OBC (cislo tlacidla) -> uplny 32-bitovy NEC ramec pre LG. */
    public static long frameForObc(int obc) {
        int cmd = reverseByte(obc & 0xFF);
        int inv = (~cmd) & 0xFF;
        return ((long) LG_PREFIX << 16) | ((long) cmd << 8) | inv;
    }

    /** Vytvori casovaciu postupnost pre jeden NEC ramec. */
    public static int[] buildPattern(long frame) {
        int[] pattern = new int[2 + 64 + 1];
        int i = 0;
        pattern[i++] = 9000;
        pattern[i++] = 4500;
        for (int bit = 31; bit >= 0; bit--) {
            pattern[i++] = 560;
            pattern[i++] = ((frame >> bit) & 1L) == 1L ? 1690 : 560;
        }
        pattern[i] = 560;
        return pattern;
    }

    /** Posle tlacidlo podla jeho OBC. */
    public boolean sendObc(int obc) {
        return sendFrame(frameForObc(obc));
    }

    /**
     * Posle hotovy casovaci vzor (napr. Kaseikyo).
     *
     * Ak telefon pozadovanu nosnu nepodporuje, pouzije sa najblizsia, ktoru
     * podporuje. Prijimace v zariadeniach maju toleranciu, takze 38 kHz
     * namiesto 37 kHz zvyknu prijat — kym odmietnuta frekvencia by
     * neodoslala vobec nic.
     */
    public boolean sendPattern(int carrierHz, int[] pattern) {
        if (!hasEmitter) {
            lastResult = "telefón nemá IR vysielač";
            return false;
        }
        int carrier = chooseCarrier(carrierHz, carrierRanges());
        int periods = carrierPeriods(carrier, pattern);
        String trvanie = String.format(java.util.Locale.ROOT, "%.0f ms",
                totalMicros(pattern) / 1000.0);
        if (periods > MAX_PERIODS) {
            // Ovladac by vzor odmietol a Android by o tom pomlcal.
            lastResult = "NEODOSLANÉ — vzor je pre vysielač príliš dlhý (" + trvanie
                    + ", " + periods + " periód, limit " + MAX_PERIODS + ")";
            return false;
        }
        try {
            irManager.transmit(carrier, pattern);
            lastResult = "systém prijal: " + (carrier / 1000) + " kHz, " + trvanie
                    + ", " + periods + " periód"
                    + (carrier != carrierHz ? " (pýtal som " + (carrierHz / 1000.0)
                    + " kHz, telefón ich nevie)" : "");
            return true;
        } catch (RuntimeException e) {
            lastResult = "chyba pri vysielaní na " + (carrier / 1000) + " kHz: "
                    + e.getClass().getSimpleName()
                    + (e.getMessage() == null ? "" : " — " + e.getMessage());
            return false;
        }
    }

    /** Kolko period nosnej vzor zaberie — tak, ako to pocita ovladac. */
    public static int carrierPeriods(int carrierHz, int[] pattern) {
        long total = 0;
        for (int d : pattern) {
            total += Math.round((double) d * carrierHz / 1_000_000.0);
        }
        return (int) Math.min(Integer.MAX_VALUE, total);
    }

    private static long totalMicros(int[] pattern) {
        long total = 0;
        for (int d : pattern) {
            total += d;
        }
        return total;
    }

    public String lastResult() {
        return lastResult;
    }

    /** Frekvencie, ktore vysielac telefonu podporuje, ako dvojice [od, do]. */
    public int[][] carrierRanges() {
        if (!hasEmitter) {
            return new int[0][];
        }
        try {
            ConsumerIrManager.CarrierFrequencyRange[] ranges = irManager.getCarrierFrequencies();
            if (ranges == null) {
                return new int[0][];
            }
            int[][] out = new int[ranges.length][];
            for (int i = 0; i < ranges.length; i++) {
                out[i] = new int[] {ranges[i].getMinFrequency(), ranges[i].getMaxFrequency()};
            }
            return out;
        } catch (RuntimeException e) {
            return new int[0][];
        }
    }

    /** Ludsky popis podporovanych frekvencii, napr. "30–60 kHz". */
    public String describeCarriers() {
        int[][] ranges = carrierRanges();
        if (ranges.length == 0) {
            return "telefón nehlási podporované frekvencie";
        }
        StringBuilder sb = new StringBuilder();
        for (int[] r : ranges) {
            if (sb.length() > 0) {
                sb.append(", ");
            }
            if (r[0] == r[1]) {
                sb.append(r[0] / 1000.0).append(" kHz");
            } else {
                sb.append(r[0] / 1000.0).append("–").append(r[1] / 1000.0).append(" kHz");
            }
        }
        return sb.toString();
    }

    /**
     * Vyberie nosnu: pozadovanu, ak ju telefon vie, inak najblizsiu podporovanu.
     * Bez udajov o podpore sa necha pozadovana — nic lepsie nevieme.
     */
    public static int chooseCarrier(int wanted, int[][] ranges) {
        if (ranges == null || ranges.length == 0) {
            return wanted;
        }
        int best = wanted;
        int bestDistance = Integer.MAX_VALUE;
        for (int[] r : ranges) {
            if (r == null || r.length < 2) {
                continue;
            }
            if (wanted >= r[0] && wanted <= r[1]) {
                return wanted;
            }
            int candidate = wanted < r[0] ? r[0] : r[1];
            int distance = Math.abs(candidate - wanted);
            if (distance < bestDistance) {
                bestDistance = distance;
                best = candidate;
            }
        }
        return best;
    }

    /** Posle lubovolny 32-bitovy ramec (pre skener a vlastne kody). */
    public boolean sendFrame(long frame) {
        return sendPattern(CARRIER_HZ, buildPattern(frame));
    }
}
