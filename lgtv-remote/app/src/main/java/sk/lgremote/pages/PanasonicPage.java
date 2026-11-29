package sk.lgremote.pages;

import android.app.Activity;
import android.content.Intent;
import android.view.Gravity;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import sk.lgremote.IrSender;
import sk.lgremote.Kaseikyo;
import sk.lgremote.KaseikyoScannerActivity;
import sk.lgremote.Ui;

import static sk.lgremote.Ui.ACCENT;
import static sk.lgremote.Ui.DANGER;
import static sk.lgremote.Ui.MUTED;
import static sk.lgremote.Ui.SURFACE;
import static sk.lgremote.Ui.TEXT;
import static sk.lgremote.Ui.button;
import static sk.lgremote.Ui.dp;
import static sk.lgremote.Ui.row;
import static sk.lgremote.Ui.sectionLabel;

/**
 * Soundbar Panasonic SC-HTB100 — len to, co sa naozaj pouziva:
 * zapnut/vypnut, hlasitost, Bluetooth a navrat na zdroj.
 *
 * Kody (protokol Kaseikyo, zariadenie A0) sa zhoduju v dvoch nezavislych
 * zdrojoch: v databaze pre seriu SC-HTB aj v zazname zo skutocneho
 * prijimaca (Tasmota, soundbar Panasonic). Bluetooth pochadza z toho
 * zaznamu a v databaze vystupoval ako nepomenovane tlacidlo.
 */
public class PanasonicPage implements RemotePage {

    private static final int DEVICE = 0xA0;

    /** Kolko ramcov vyslat na jedno stlacenie — ako pri skutocnom ovladaci. */
    private static final int FRAMES = 2;

    private Activity activity;
    private IrSender ir;
    private TextView diagnostics;

    @Override
    public String title() {
        return "Soundbar Panasonic";
    }

    @Override
    public String subtitle() {
        return "SC-HTB100 · infračervené";
    }

    @Override
    public int background() {
        return Ui.BG_PURPLE;
    }

    @Override
    public View create(Activity a) {
        this.activity = a;
        this.ir = new IrSender(a);

        ScrollView scroll = new ScrollView(a);
        scroll.setBackgroundColor(background());
        LinearLayout root = new LinearLayout(a);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setPadding(dp(a, 10), dp(a, 4), dp(a, 10), dp(a, 24));
        scroll.addView(root);

        if (!ir.hasEmitter()) {
            root.addView(Ui.note(a,
                    "Tento telefón nemá infračervený vysielač, "
                    + "takže tlačidlá neodošlú nič.", DANGER));
        }

        root.addView(sectionLabel(a, "Napájanie"));
        root.addView(tall(row(a, key("⏻  Zapnúť / Vypnúť", 0x00, 0x3D, false, DANGER))));

        root.addView(sectionLabel(a, "Hlasitosť"));
        root.addView(tall(row(a,
                key("Hlas −", 0x00, 0x21, true, SURFACE),
                key("🔇", 0x00, 0x32, false, SURFACE),
                key("Hlas +", 0x00, 0x20, true, SURFACE))));

        root.addView(sectionLabel(a, "Zdroj zvuku"));
        root.addView(tall(row(a,
                key("Bluetooth", 0x1C, 0xA0, false, ACCENT),
                key("Prepnúť zdroj", 0x00, 0x86, false, SURFACE))));

        root.addView(sectionLabel(a, "Diagnostika"));
        diagnostics = new TextView(a);
        diagnostics.setTextColor(MUTED);
        diagnostics.setTextSize(12);
        diagnostics.setTypeface(android.graphics.Typeface.MONOSPACE);
        diagnostics.setGravity(Gravity.START);
        diagnostics.setPadding(dp(a, 12), dp(a, 12), dp(a, 12), dp(a, 12));
        diagnostics.setBackground(Ui.pill(a, 0xFF1A1424, 12));
        root.addView(diagnostics);
        refreshDiagnostics();

        root.addView(sectionLabel(a, "Ak niečo nefunguje"));
        root.addView(row(a, button(a, "Skener kódov", SURFACE, MUTED, false,
                () -> activity.startActivity(
                        new Intent(activity, KaseikyoScannerActivity.class)))));
        return scroll;
    }

    /** Vyssie tlacidla — stranka ma len par funkcii, nech sa dobre trafia. */
    private LinearLayout tall(LinearLayout row) {
        for (int i = 0; i < row.getChildCount(); i++) {
            View child = row.getChildAt(i);
            LinearLayout.LayoutParams lp = (LinearLayout.LayoutParams) child.getLayoutParams();
            lp.height = dp(activity, 72);
            child.setLayoutParams(lp);
        }
        return row;
    }

    private Button key(String label, final int subdevice, final int function,
                       boolean repeat, int fill) {
        return button(activity, label, fill, TEXT, repeat, () -> {
            ir.sendPattern(Kaseikyo.CARRIER_HZ,
                    Kaseikyo.buildPress(DEVICE, subdevice, function, FRAMES));
            refreshDiagnostics();
        });
    }

    private void refreshDiagnostics() {
        if (diagnostics == null) {
            return;
        }
        diagnostics.setText("vysielač telefónu: " + ir.describeCarriers()
                + "\nposledné stlačenie: " + ir.lastResult());
    }
}
