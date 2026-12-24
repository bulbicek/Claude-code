package sk.hmkac.app;

import android.Manifest;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.AtomicFile;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import androidx.core.content.FileProvider;
import androidx.webkit.WebViewAssetLoader;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.TreeSet;

/** Rozhranie aplikácie je web z priečinka hmkac (v APK, bez internetu); nahrávanie, súbory a zdieľanie sú natívne. */
public class MainActivity extends Activity implements RecorderService.Listener {
    private static final String RECORD = "sk.hmkac.app.RECORD";
    private static final String HOST = "https://appassets.androidplatform.net";
    private static long lastGone = -60_000;
    private WebView web;
    private boolean resumed, stale;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .addPathHandler("/ideas/", new WebViewAssetLoader.InternalStoragePathHandler(this, RecorderService.dir(this)))
                .build();
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setTextZoom(100);
        web.setBackgroundColor(getColor(R.color.bg));
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !r.getUrl().toString().startsWith(HOST);
            }

            /** Systém môže pri nedostatku pamäte zrušiť zobrazovací proces; bez tohto by padla aj bežiaca nahrávka. */
            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                Log.w("Hmkac", "render process gone, crash=" + d.didCrash());
                long now = SystemClock.elapsedRealtime();
                boolean again = now - lastGone < 20_000;
                lastGone = now;
                if (again) finish(); else if (resumed) recreate(); else stale = true;
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "HM");
        setContentView(web);
        RecorderService.listener = this;
        web.loadUrl(HOST + "/assets/www/index.html");
        if (state == null) handle(getIntent());
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (stale) recreate();
    }

    @Override
    protected void onPause() {
        resumed = false;
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        handle(intent);
    }

    /** Skratka „Nahrať nápad“ na ploche spustí nahrávanie hneď. */
    private void handle(Intent i) {
        if (i != null && RECORD.equals(i.getAction())) startRecording();
    }

    private void startRecording() {
        if (RecorderService.currentId != null) return;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(Build.VERSION.SDK_INT >= 33
                    ? new String[]{Manifest.permission.RECORD_AUDIO, Manifest.permission.POST_NOTIFICATIONS}
                    : new String[]{Manifest.permission.RECORD_AUDIO}, 1);
            return;
        }
        try {
            startForegroundService(new Intent(this, RecorderService.class));
        } catch (RuntimeException e) {
            Log.e("Hmkac", "start", e);
            onRecorder("error", null);
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        if (names.length == 0) return;   // okno sa zavrelo bez odpovede
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) startRecording();
        else onRecorder("denied", null);
    }

    @Override
    public void onRecorder(String event, String id) {
        web.evaluateJavascript("window.hmkacEvent&&hmkacEvent(" + JSONObject.quote(event) + "," + (id == null ? "null" : JSONObject.quote(id)) + ")", null);
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onDestroy() {
        if (RecorderService.listener == this) RecorderService.listener = null;
        web.destroy();
        super.onDestroy();
    }

    private File metaDir() {
        File d = new File(getFilesDir(), "meta");
        d.mkdirs();
        return d;
    }

    private static String checked(String id) {
        if (!id.matches("\\d{8}-\\d{6}")) throw new IllegalArgumentException(id);
        return id;
    }

    /** Funkcie dostupné z JavaScriptu ako window.HM (bežia mimo hlavného vlákna). */
    private class Bridge {
        @JavascriptInterface
        public String list() throws Exception {
            TreeSet<String> ids = new TreeSet<>();
            for (File dir : new File[]{RecorderService.dir(MainActivity.this), metaDir()}) {
                String[] names = dir.list();
                if (names != null) for (String n : names) if (n.matches("\\d{8}-\\d{6}\\.(wav|json)(\\.bak)?")) ids.add(n.substring(0, 15));
            }
            JSONArray out = new JSONArray();
            for (String id : ids) {
                if (id.equals(RecorderService.currentId)) continue;
                File wav = new File(RecorderService.dir(MainActivity.this), id + ".wav");
                Object meta = JSONObject.NULL;
                try {
                    meta = new JSONObject(new String(new AtomicFile(new File(metaDir(), id + ".json")).readFully(), StandardCharsets.UTF_8));
                } catch (Exception e) {
                    if (wav.exists()) RecorderService.repair(wav); else continue;   // ešte neprepísané
                }
                out.put(new JSONObject().put("id", id).put("audio", wav.length() > 44).put("meta", meta));
            }
            return out.toString();
        }

        @JavascriptInterface
        public boolean save(String id, String json) {
            AtomicFile f = new AtomicFile(new File(metaDir(), checked(id) + ".json"));
            FileOutputStream o = null;
            try {
                o = f.startWrite();
                o.write(json.getBytes(StandardCharsets.UTF_8));
                f.finishWrite(o);
                return true;
            } catch (IOException e) {
                if (o != null) f.failWrite(o);
                return false;
            }
        }

        @JavascriptInterface
        public void remove(String id) {
            new AtomicFile(new File(metaDir(), checked(id) + ".json")).delete();
            new File(RecorderService.dir(MainActivity.this), id + ".wav").delete();
        }

        @JavascriptInterface
        public void start() { runOnUiThread(MainActivity.this::startRecording); }

        @JavascriptInterface
        public void stop() {
            if (RecorderService.currentId != null) startService(new Intent(MainActivity.this, RecorderService.class).setAction(RecorderService.STOP));
        }

        @JavascriptInterface
        public String status() throws Exception {
            String id = RecorderService.currentId;
            return new JSONObject().put("id", id == null ? JSONObject.NULL : id)
                    .put("ms", id == null ? 0 : SystemClock.elapsedRealtime() - RecorderService.startedAt).toString();
        }

        @JavascriptInterface
        public String live() throws Exception {
            return new JSONObject().put("rate", RecorderService.rate).put("data", Base64.encodeToString(RecorderService.liveBytes(), Base64.NO_WRAP)).toString();
        }

        @JavascriptInterface
        public void share(String json) throws Exception {
            File dir = new File(getCacheDir(), "share");
            dir.mkdirs();
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) if (f.lastModified() < System.currentTimeMillis() - 3_600_000L) f.delete();
            JSONArray files = new JSONArray(json);
            ArrayList<Uri> uris = new ArrayList<>();
            ClipData clip = null;
            for (int i = 0; i < files.length(); i++) {
                JSONObject f = files.getJSONObject(i);
                File t = new File(dir, new File(f.getString("name")).getName());
                if (f.has("id")) Files.copy(new File(RecorderService.dir(MainActivity.this), checked(f.getString("id")) + ".wav").toPath(), t.toPath(), StandardCopyOption.REPLACE_EXISTING);
                else Files.write(t.toPath(), Base64.decode(f.getString("data"), Base64.DEFAULT));
                Uri u = FileProvider.getUriForFile(MainActivity.this, "sk.hmkac.app.files", t);
                uris.add(u);
                if (clip == null) clip = ClipData.newRawUri(null, u); else clip.addItem(new ClipData.Item(u));
            }
            Intent send = new Intent(uris.size() == 1 ? Intent.ACTION_SEND : Intent.ACTION_SEND_MULTIPLE);
            send.setType(files.getJSONObject(0).getString("mime")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setClipData(clip);
            if (uris.size() == 1) send.putExtra(Intent.EXTRA_STREAM, uris.get(0)); else send.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            startActivity(Intent.createChooser(send, null));
        }

        /** Uloží do Stiahnuté/Hmkac. Pred Androidom 10 by bolo treba povolenie k súborom, tam zostáva zdieľanie. */
        @JavascriptInterface
        public boolean download(String name, String mime, String data) {
            if (Build.VERSION.SDK_INT < 29) return false;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
            v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Hmkac");
            Uri u = null;
            try {
                u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) return false;
                try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(Base64.decode(data, Base64.DEFAULT)); }
                return true;
            } catch (IOException | RuntimeException e) {
                Log.e("Hmkac", "download", e);
                if (u != null) getContentResolver().delete(u, null, null);
                return false;
            }
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Hmkáč", text)));
        }

        @JavascriptInterface
        public void bars(String top, String bottom, boolean darkTop) {
            runOnUiThread(() -> {
                getWindow().setStatusBarColor(Color.parseColor(top));
                getWindow().setNavigationBarColor(Color.parseColor(bottom));
                boolean darkBottom = Color.luminance(Color.parseColor(bottom)) < 0.4f;
                getWindow().getDecorView().setSystemUiVisibility((darkTop ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR)
                        | (darkBottom ? 0 : View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR));
            });
        }
    }
}
