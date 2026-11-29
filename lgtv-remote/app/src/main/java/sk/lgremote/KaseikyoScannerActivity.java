package sk.lgremote;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.InputType;
import android.view.Gravity;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;

import static sk.lgremote.Ui.ACCENT;
import static sk.lgremote.Ui.BG_PURPLE;
import static sk.lgremote.Ui.DANGER;
import static sk.lgremote.Ui.MUTED;
import static sk.lgremote.Ui.SURFACE;
import static sk.lgremote.Ui.TEXT;
import static sk.lgremote.Ui.button;
import static sk.lgremote.Ui.dp;
import static sk.lgremote.Ui.row;
import static sk.lgremote.Ui.sectionLabel;

/**
 * Hladanie kodov Panasonicu, ked tie zname nezaberaju.
 *
 * Kod ma tri casti: zariadenie (D), podskupinu (S) a tlacidlo (F).
 * Appka vie jednu z nich prejst celu sama — 256 hodnot za necele dve
 * minuty — zatial co pouzivatel sleduje zariadenie. Ked zareaguje,
 * zastavi sa a v zozname poslednych kodov sa da dohladat, ktory to bol.
 */
public class KaseikyoScannerActivity extends Activity {

    private static final int CARRIER = 36000;
    private static final int FRAMES = 2;
    private static final int STEP_MS = 450;
    private static final int HISTORY = 8;

    private static final int FIELD_D = 0;
    private static final int FIELD_S = 1;
    private static final int FIELD_F = 2;

    private IrSender ir;
    private final int[] code = {0xA0, 0x00, 0x3D};   // napajanie: zaklad hladania
    private int field = FIELD_D;
    private int steps = 0;
    private boolean running = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Deque<int[]> history = new ArrayDeque<>();

    private TextView readout;
    private TextView progress;
    private Button[] fieldButtons;
    private LinearLayout historyBlock;

    private final Runnable stepper = new Runnable() {
        @Override public void run() {
            if (!running) {
                return;
            }
            sendCurrent();
            steps++;
            if (steps >= 256) {
                stop("prešiel som všetkých 256 hodnôt, bez zastavenia");
                return;
            }
            code[field] = (code[field] + 1) & 0xFF;
            updateReadout();
            handler.postDelayed(this, STEP_MS);
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        ir = new IrSender(this);

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG_PURPLE);
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(this, 14), dp(this, 18), dp(this, 14), dp(this, 24));
        scroll.addView(root);

        TextView title = new TextView(this);
        title.setText("Hľadanie kódov soundbaru");
        title.setTextColor(TEXT);
        title.setTextSize(21);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        root.addView(Ui.note(this,
                "Appka sama prechádza varianty kódu na zapnutie. Namier telefón na "
                + "soundbar a sleduj jeho kontrolku. Keď zareaguje, stlač Zastaviť — "
                + "potom v zozname nižšie skús posledné kódy po jednom.", MUTED));

        readout = new TextView(this);
        readout.setTextColor(ACCENT);
        readout.setTextSize(26);
        readout.setTypeface(android.graphics.Typeface.MONOSPACE);
        readout.setGravity(Gravity.CENTER);
        readout.setPadding(0, dp(this, 14), 0, dp(this, 4));
        root.addView(readout);

        progress = new TextView(this);
        progress.setTextColor(MUTED);
        progress.setTextSize(13);
        progress.setGravity(Gravity.CENTER);
        progress.setPadding(0, 0, 0, dp(this, 10));
        root.addView(progress);

        root.addView(sectionLabel(this, "Čo prechádzať"));
        fieldButtons = new Button[] {
                button(this, "Zariadenie", SURFACE, TEXT, false, () -> selectField(FIELD_D)),
                button(this, "Podskupina", SURFACE, TEXT, false, () -> selectField(FIELD_S)),
                button(this, "Tlačidlo", SURFACE, TEXT, false, () -> selectField(FIELD_F))};
        root.addView(row(this, fieldButtons));

        root.addView(row(this,
                button(this, "▶  Spustiť", ACCENT, TEXT, false, this::start),
                button(this, "■  Zastaviť", DANGER, TEXT, false, () -> stop("zastavené"))));

        root.addView(sectionLabel(this, "Posledné odoslané — ťukni a pošli znova"));
        historyBlock = new LinearLayout(this);
        historyBlock.setOrientation(LinearLayout.VERTICAL);
        root.addView(historyBlock);

        root.addView(sectionLabel(this, "Ručne"));
        root.addView(row(this,
                button(this, "−1", SURFACE, TEXT, false, () -> nudge(-1)),
                button(this, "+1", SURFACE, TEXT, false, () -> nudge(1)),
                button(this, "Odoslať", ACCENT, TEXT, false, this::sendCurrent)));

        final EditText input = new EditText(this);
        input.setHint("vlastný kód, napr. A0 00 3D");
        input.setHintTextColor(MUTED);
        input.setTextColor(TEXT);
        input.setInputType(InputType.TYPE_CLASS_TEXT);
        input.setBackground(Ui.pill(this, SURFACE, 12));
        input.setPadding(dp(this, 14), dp(this, 14), dp(this, 14), dp(this, 14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT);
        lp.setMargins(dp(this, 3), dp(this, 6), dp(this, 3), dp(this, 3));
        root.addView(input, lp);
        root.addView(row(this,
                button(this, "Odoslať zadaný kód", SURFACE, TEXT, false, () -> {
                    int[] parsed = parse(input.getText().toString());
                    if (parsed == null) {
                        progress.setText("zadaj tri šestnástkové hodnoty, napr. A0 00 3D");
                        return;
                    }
                    System.arraycopy(parsed, 0, code, 0, 3);
                    updateReadout();
                    sendCurrent();
                })));

        selectField(FIELD_D);
        setContentView(scroll);
    }

    /** "A0 00 3D" alebo "a0,0,3d" -> {0xA0, 0x00, 0x3D}; inak null. */
    static int[] parse(String text) {
        String[] parts = text.trim().split("[\\s,;:]+");
        if (parts.length != 3) {
            return null;
        }
        int[] out = new int[3];
        try {
            for (int i = 0; i < 3; i++) {
                out[i] = Integer.parseInt(parts[i], 16);
                if (out[i] < 0 || out[i] > 0xFF) {
                    return null;
                }
            }
        } catch (NumberFormatException e) {
            return null;
        }
        return out;
    }

    private void selectField(int which) {
        if (running) {
            return;
        }
        field = which;
        String[] names = {"Zariadenie", "Podskupina", "Tlačidlo"};
        for (int i = 0; i < fieldButtons.length; i++) {
            fieldButtons[i].setText((i == field ? "● " : "") + names[i]);
        }
        updateReadout();
    }

    private void start() {
        if (running) {
            return;
        }
        running = true;
        steps = 0;
        code[field] = 0x00;   // vzdy cely rozsah od zaciatku
        updateReadout();
        handler.post(stepper);
    }

    private void stop(String why) {
        running = false;
        handler.removeCallbacks(stepper);
        progress.setText(why + " · posledný: " + format(history.peekFirst()));
    }

    private void nudge(int delta) {
        if (running) {
            return;
        }
        code[field] = (code[field] + delta) & 0xFF;
        updateReadout();
    }

    private void sendCurrent() {
        final int[] sent = code.clone();
        ir.sendFramesAsync(CARRIER, Kaseikyo.buildPattern(sent[0], sent[1], sent[2]), FRAMES, null);
        remember(sent);
    }

    private void remember(int[] sent) {
        history.addFirst(sent);
        while (history.size() > HISTORY) {
            history.removeLast();
        }
        historyBlock.removeAllViews();
        for (final int[] c : history) {
            historyBlock.addView(row(this, button(this, format(c), SURFACE, TEXT, false, () -> {
                ir.sendFramesAsync(CARRIER, Kaseikyo.buildPattern(c[0], c[1], c[2]), FRAMES, null);
                progress.setText("znova odoslané: " + format(c));
            })));
        }
    }

    private void updateReadout() {
        String[] parts = new String[3];
        for (int i = 0; i < 3; i++) {
            String hex = String.format(Locale.ROOT, "%02X", code[i]);
            parts[i] = i == field ? "[" + hex + "]" : hex;
        }
        readout.setText(parts[0] + " " + parts[1] + " " + parts[2]);
        if (running) {
            progress.setText("krok " + (steps + 1) + " z 256");
        } else if (progress.getText().length() == 0) {
            progress.setText("zvoľ, čo prechádzať, a stlač Spustiť");
        }
    }

    private static String format(int[] c) {
        return c == null ? "—" : String.format(Locale.ROOT, "%02X %02X %02X", c[0], c[1], c[2]);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (running) {
            stop("zastavené pri odchode z obrazovky");
        }
    }
}
