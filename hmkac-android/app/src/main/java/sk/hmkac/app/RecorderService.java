package sk.hmkac.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Nahráva mikrofón do WAV súboru. Beží ako služba v popredí, preto pokračuje aj so zamknutým telefónom. */
public class RecorderService extends Service {
    static final String STOP = "sk.hmkac.app.STOP";
    private static final String CHANNEL = "recording";
    private static final int MAX_MINUTES = 15;
    private static final int LIVE = 4096;

    interface Listener { void onRecorder(String event, String id); }

    /** Aktivita, ktorá chce vedieť o začiatku a konci (volá sa na hlavnom vlákne). */
    static volatile Listener listener;
    static volatile String currentId;
    static volatile long startedAt;
    static volatile int rate = 22050;
    private static final short[] live = new short[LIVE];
    private static int livePos;

    private volatile boolean running;
    private Thread thread;

    static File dir(Context c) {
        File d = new File(c.getFilesDir(), "ideas");
        d.mkdirs();
        return d;
    }

    /** Posledné vzorky (16-bit little endian) pre živé zobrazenie tónu. */
    static byte[] liveBytes() {
        ByteBuffer b = ByteBuffer.allocate(LIVE * 2).order(ByteOrder.LITTLE_ENDIAN);
        synchronized (live) {
            for (int i = 0; i < LIVE; i++) b.putShort(live[(livePos + i) % LIVE]);
        }
        return b.array();
    }

    @Override
    public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || STOP.equals(intent.getAction())) {
            running = false;
            if (thread == null) stopSelf();
            return START_NOT_STICKY;
        }
        if (thread != null) return START_NOT_STICKY;
        try {
            Notification n = notification();
            if (Build.VERSION.SDK_INT >= 30) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            else startForeground(1, n);
        } catch (RuntimeException e) {
            Log.e("Hmkac", "startForeground", e);
            tell("error", null);
            stopSelf();
            return START_NOT_STICKY;
        }
        running = true;
        thread = new Thread(this::record, "recorder");
        thread.start();
        return START_NOT_STICKY;
    }

    private Notification notification() {
        getSystemService(NotificationManager.class).createNotificationChannel(
                new NotificationChannel(CHANNEL, getString(R.string.recording), NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, RecorderService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_record).setContentTitle(getString(R.string.recording))
                .setUsesChronometer(true).setWhen(System.currentTimeMillis()).setOngoing(true)
                .setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(open)
                .addAction(new Notification.Action.Builder(null, getString(R.string.stop), stop).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }

    @SuppressWarnings("MissingPermission")   // povolenie overuje MainActivity
    private static AudioRecord openMic() {
        // VOICE_RECOGNITION: bez potláčania šumu, ktoré by dlhé tóny stíšilo; 44,1 kHz podporuje každý telefón
        for (int source : new int[]{MediaRecorder.AudioSource.VOICE_RECOGNITION, MediaRecorder.AudioSource.MIC}) {
            for (int r : new int[]{22050, 44100}) {
                try {
                    int min = AudioRecord.getMinBufferSize(r, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                    if (min <= 0) continue;
                    AudioRecord a = new AudioRecord(source, r, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, r * 2));
                    if (a.getState() == AudioRecord.STATE_INITIALIZED) {
                        a.startRecording();
                        if (a.getRecordingState() == AudioRecord.RECORDSTATE_RECORDING) return a;
                    }
                    a.release();
                } catch (RuntimeException e) {
                    Log.w("Hmkac", "mic " + source + "/" + r, e);
                }
            }
        }
        return null;
    }

    private void record() {
        String id = new SimpleDateFormat("yyyyMMdd-HHmmss", Locale.ROOT).format(new Date());
        File file = new File(dir(this), id + ".wav");
        PowerManager.WakeLock wake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "hmkac:rec");
        wake.acquire((MAX_MINUTES + 1) * 60_000L);
        AudioRecord mic = null;
        long total = 0;
        boolean ok = false;
        try (RandomAccessFile out = new RandomAccessFile(file, "rw")) {
            mic = openMic();
            if (mic == null) throw new IOException("mikrofón nie je dostupný");
            int r = mic.getSampleRate();
            out.write(header(r, 0));
            synchronized (live) { java.util.Arrays.fill(live, (short) 0); livePos = 0; }
            rate = r;
            startedAt = SystemClock.elapsedRealtime();
            currentId = id;
            tell("started", id);
            short[] buf = new short[1024];
            ByteBuffer bytes = ByteBuffer.allocate(buf.length * 2).order(ByteOrder.LITTLE_ENDIAN);
            while (running && total < (long) r * 60 * MAX_MINUTES) {
                int n = mic.read(buf, 0, buf.length);
                if (n < 0) throw new IOException("čítanie mikrofónu: " + n);
                bytes.clear();
                synchronized (live) {
                    for (int i = 0; i < n; i++) {
                        bytes.putShort(buf[i]);
                        live[livePos] = buf[i];
                        livePos = (livePos + 1) % LIVE;
                    }
                }
                out.write(bytes.array(), 0, n * 2);
                total += n;
            }
            ok = true;
        } catch (IOException | RuntimeException e) {
            Log.e("Hmkac", "record", e);   // čo sa stihlo nahrať, v súbore zostáva
        } finally {
            if (mic != null) mic.release();
            if (total == 0) file.delete(); else repair(file);
            if (wake.isHeld()) wake.release();
            currentId = null;
        }
        final boolean good = ok && total > 0;
        new Handler(Looper.getMainLooper()).post(() -> {
            stopForeground(STOP_FOREGROUND_REMOVE);
            thread = null;
            stopSelf();
            if (listener != null) listener.onRecorder(good ? "stopped" : "error", good ? id : null);
        });
    }

    private static void tell(String event, String id) {
        new Handler(Looper.getMainLooper()).post(() -> { if (listener != null) listener.onRecorder(event, id); });
    }

    private static byte[] header(int rate, int data) {
        return ByteBuffer.allocate(44).order(ByteOrder.LITTLE_ENDIAN)
                .put("RIFF".getBytes()).putInt(36 + data).put("WAVEfmt ".getBytes()).putInt(16)
                .putShort((short) 1).putShort((short) 1).putInt(rate).putInt(rate * 2)
                .putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt(data).array();
    }

    /** Doplní dĺžku do hlavičky; opraví aj nahrávku prerušenú vybitím telefónu. */
    static void repair(File f) {
        try (RandomAccessFile r = new RandomAccessFile(f, "rw")) {
            int data = (int) (r.length() - 44) & ~1;
            if (data <= 0) return;
            r.seek(40);
            if (Integer.reverseBytes(r.readInt()) == data) return;
            r.seek(4);
            r.writeInt(Integer.reverseBytes(36 + data));
            r.seek(40);
            r.writeInt(Integer.reverseBytes(data));
        } catch (IOException e) {
            Log.w("Hmkac", "repair", e);
        }
    }

    @Override
    public void onDestroy() {
        running = false;
        super.onDestroy();
    }
}
