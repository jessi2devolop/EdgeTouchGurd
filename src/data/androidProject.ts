import { AndroidFile, GuardConfig } from '../types';
import { getDevicePreset } from '../utils/units';

function escapeJavaString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function generateAndroidProject(config: GuardConfig): AndroidFile[] {
  const device = getDevicePreset(config.deviceId);
  const defaultRegionsCode =
    config.regions.length > 0
      ? config.regions
          .map(
            (r) =>
              `        list.add(new BlockedRegion("${escapeJavaString(r.id)}", "${escapeJavaString(
                r.label
              )}", ${Math.round(r.xPx)}, ${Math.round(r.yPx)}, ${Math.round(
                r.widthPx
              )}, ${Math.round(r.heightPx)}, ${r.enabled}));`
          )
          .join('\n')
      : '        // No default regions exported from simulator.';

  const overlayAlphaInt = Math.round(config.overlayOpacity * 255);

  const files: AndroidFile[] = [
    {
      path: 'settings.gradle',
      category: 'Gradle & CI',
      language: 'gradle',
      summary: 'Root Gradle settings declaring the :app module and repositories.',
      content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "EdgeTouchGuard"
include ':app'
`,
    },
    {
      path: 'build.gradle',
      category: 'Gradle & CI',
      language: 'gradle',
      summary: 'Top-level Gradle build configuration using Android Gradle Plugin 7.4.2.',
      content: `plugins {
    id 'com.android.application' version '7.4.2' apply false
}

task clean(type: Delete) {
    delete rootProject.buildDir
}
`,
    },
    {
      path: 'gradle.properties',
      category: 'Gradle & CI',
      language: 'properties',
      summary: 'AndroidX and JVM memory configuration for stable Android Studio builds.',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.enableJetifier=true
android.nonTransitiveRClass=false
`,
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      category: 'Gradle & CI',
      language: 'properties',
      summary: 'Gradle 7.5 distribution configuration compatible with AGP 7.4.2 and JDK 11.',
      content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-7.5-bin.zip
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
    },
    {
      path: 'app/build.gradle',
      category: 'Gradle & CI',
      language: 'gradle',
      summary: 'App module targeting Android 10 (API 29) with Java 8 and API-29-safe AndroidX libraries.',
      content: `plugins {
    id 'com.android.application'
}

android {
    namespace 'com.edgetouchguard.app'
    compileSdkVersion 29

    defaultConfig {
        applicationId "com.edgetouchguard.app"
        minSdkVersion 23
        targetSdkVersion 29
        versionCode 1
        versionName "1.0.0"
    }

    buildTypes {
        release {
            minifyEnabled false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }

    compileOptions {
        sourceCompatibility JavaVersion.VERSION_1_8
        targetCompatibility JavaVersion.VERSION_1_8
    }
}

dependencies {
    // Versions explicitly selected for compileSdkVersion 29 (Android 10) compatibility.
    implementation 'androidx.appcompat:appcompat:1.2.0'
    implementation 'androidx.core:core:1.3.2'
    implementation 'androidx.recyclerview:recyclerview:1.1.0'
    implementation 'com.google.android.material:material:1.2.1'
}
`,
    },
    {
      path: 'app/proguard-rules.pro',
      category: 'Gradle & CI',
      language: 'text',
      summary: 'Standard ProGuard keep rules placeholder.',
      content: `# Keep Android components and model classes if minifyEnabled is turned on later.
-keep class com.edgetouchguard.app.** { *; }
`,
    },
    {
      path: '.github/workflows/build-apk.yml',
      category: 'Gradle & CI',
      language: 'yaml',
      summary: 'GitHub Actions workflow that compiles a downloadable app-debug.apk automatically.',
      content: `name: Build Edge Touch Guard APK

on:
  workflow_dispatch:
  push:
    branches: [ main, master ]

jobs:
  build-debug-apk:
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Set up JDK 11
        uses: actions/setup-java@v4
        with:
          distribution: 'temurin'
          java-version: '11'

      - name: Set up Android SDK (API 29)
        uses: android-actions/setup-android@v3

      - name: Install Android 10 SDK platform and build tools
        run: sdkmanager "platforms;android-29" "build-tools;29.0.3"

      - name: Set up Gradle 7.5
        uses: gradle/actions/setup-gradle@v4
        with:
          gradle-version: '7.5'

      - name: Compile debug APK
        run: gradle assembleDebug --stacktrace

      - name: Upload APK artifact
        uses: actions/upload-artifact@v4
        with:
          name: EdgeTouchGuard-debug-apk
          path: app/build/outputs/apk/debug/app-debug.apk
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      category: 'Manifest',
      language: 'xml',
      summary: 'Declares overlay, foreground service, boot receiver, picker activity, and optional Accessibility service.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="com.edgetouchguard.app">

    <!-- Required to place touch-consuming overlay rectangles over other apps. -->
    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />

    <!-- Required on Android 9+ (API 28+) to keep the overlay service alive with a persistent notification. -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />

    <!-- Optional: allows restoring the guard after reboot if the user enabled it beforehand. -->
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />

    <application
        android:allowBackup="true"
        android:icon="@drawable/ic_shield_guard"
        android:label="@string/app_name"
        android:roundIcon="@drawable/ic_shield_guard"
        android:supportsRtl="true"
        android:theme="@style/AppTheme">

        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:launchMode="singleTop">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <activity
            android:name=".RegionPickerActivity"
            android:exported="false"
            android:label="@string/picker_title"
            android:theme="@style/PickerTheme" />

        <service
            android:name=".TouchGuardOverlayService"
            android:enabled="true"
            android:exported="false" />

        <!-- Optional companion Accessibility Service. Does NOT bypass Android 10 lock screen or tapjacking limits. -->
        <service
            android:name=".TouchGuardAccessibilityService"
            android:enabled="true"
            android:exported="false"
            android:label="@string/accessibility_service_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>

        <receiver
            android:name=".OverlayActionReceiver"
            android:exported="false">
            <intent-filter>
                <action android:name="com.edgetouchguard.app.ACTION_TOGGLE_GUARD" />
                <action android:name="com.edgetouchguard.app.ACTION_STOP_SERVICE" />
            </intent-filter>
        </receiver>

        <receiver
            android:name=".BootReceiver"
            android:enabled="true"
            android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>

    </application>
</manifest>
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/BlockedRegion.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Model representing one rectangular blocked touch zone with JSON serialization.',
      content: `package com.edgetouchguard.app;

import org.json.JSONException;
import org.json.JSONObject;

public class BlockedRegion {
    public String id;
    public String label;
    public int xPx;
    public int yPx;
    public int widthPx;
    public int heightPx;
    public boolean enabled;

    public BlockedRegion(
            String id,
            String label,
            int xPx,
            int yPx,
            int widthPx,
            int heightPx,
            boolean enabled) {
        this.id = id;
        this.label = label;
        this.xPx = xPx;
        this.yPx = yPx;
        this.widthPx = widthPx;
        this.heightPx = heightPx;
        this.enabled = enabled;
    }

    public JSONObject toJson() throws JSONException {
        JSONObject obj = new JSONObject();
        obj.put("id", id);
        obj.put("label", label);
        obj.put("xPx", xPx);
        obj.put("yPx", yPx);
        obj.put("widthPx", widthPx);
        obj.put("heightPx", heightPx);
        obj.put("enabled", enabled);
        return obj;
    }

    public static BlockedRegion fromJson(JSONObject obj) throws JSONException {
        return new BlockedRegion(
                obj.getString("id"),
                obj.optString("label", "Blocked Zone"),
                obj.optInt("xPx", 0),
                obj.optInt("yPx", 0),
                Math.max(24, obj.optInt("widthPx", 80)),
                Math.max(24, obj.optInt("heightPx", 200)),
                obj.optBoolean("enabled", true)
        );
    }

    public void clampToScreen(int screenWidth, int screenHeight) {
        int minSize = 24;
        widthPx = Math.max(minSize, Math.min(widthPx, screenWidth));
        heightPx = Math.max(minSize, Math.min(heightPx, screenHeight));
        xPx = Math.max(0, Math.min(xPx, screenWidth - widthPx));
        yPx = Math.max(0, Math.min(yPx, screenHeight - heightPx));
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/UnitConverter.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Converts physical millimeters (mm) to pixels (px) using device xdpi/ydpi with safe fallback.',
      content: `package com.edgetouchguard.app;

import android.content.Context;
import android.graphics.Point;
import android.util.DisplayMetrics;
import android.view.Display;
import android.view.WindowManager;

/**
 * Physical mm <-> px converter.
 * Note: Some Android OEMs report inaccurate DisplayMetrics.xdpi / ydpi values.
 * If reported DPI looks unrealistic, this helper falls back to densityDpi.
 */
public final class UnitConverter {
    private static final float MM_PER_INCH = 25.4f;

    private UnitConverter() {}

    public static float getSafeXDpi(DisplayMetrics dm) {
        return isSaneDpi(dm.xdpi) ? dm.xdpi : dm.densityDpi;
    }

    public static float getSafeYDpi(DisplayMetrics dm) {
        return isSaneDpi(dm.ydpi) ? dm.ydpi : dm.densityDpi;
    }

    private static boolean isSaneDpi(float dpi) {
        return !Float.isNaN(dpi) && !Float.isInfinite(dpi) && dpi >= 80f && dpi <= 1000f;
    }

    public static int mmToPxX(float mm, DisplayMetrics dm) {
        return Math.round((mm * getSafeXDpi(dm)) / MM_PER_INCH);
    }

    public static int mmToPxY(float mm, DisplayMetrics dm) {
        return Math.round((mm * getSafeYDpi(dm)) / MM_PER_INCH);
    }

    public static float pxToMmX(int px, DisplayMetrics dm) {
        return (px * MM_PER_INCH) / getSafeXDpi(dm);
    }

    public static float pxToMmY(int px, DisplayMetrics dm) {
        return (px * MM_PER_INCH) / getSafeYDpi(dm);
    }

    public static Point getRealScreenSize(Context context) {
        WindowManager wm = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
        Point size = new Point(1080, 1920);
        if (wm != null) {
            Display display = wm.getDefaultDisplay();
            if (display != null) {
                display.getRealSize(size);
            }
        }
        return size;
    }

    public static DisplayMetrics getRealDisplayMetrics(Context context) {
        DisplayMetrics dm = new DisplayMetrics();
        WindowManager wm = (WindowManager) context.getSystemService(Context.WINDOW_SERVICE);
        if (wm != null && wm.getDefaultDisplay() != null) {
            wm.getDefaultDisplay().getRealMetrics(dm);
        } else {
            dm = context.getResources().getDisplayMetrics();
        }
        return dm;
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/GuardSettings.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Auto-saved SharedPreferences repository synced with the regions configured in the simulator.',
      content: `package com.edgetouchguard.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Point;

import org.json.JSONArray;
import org.json.JSONException;

import java.util.ArrayList;
import java.util.List;

/**
 * Automatically saves every user preference and blocked region to SharedPreferences.
 * Default regions below match the configuration exported from the Edge Touch Guard Studio
 * (reference device: ${device.name}, ${device.widthPx}x${device.heightPx}).
 */
public class GuardSettings {
    private static final String PREF_NAME = "edge_touch_guard_prefs";
    private static final String KEY_GLOBAL_ENABLED = "global_enabled";
    private static final String KEY_PERSISTENT_NOTIFICATION = "persistent_notification";
    private static final String KEY_USE_MM = "use_mm";
    private static final String KEY_OVERLAY_ALPHA = "overlay_alpha";
    private static final String KEY_REGIONS_JSON = "regions_json";
    private static final String KEY_INITIALIZED = "initialized_v1";

    private final SharedPreferences prefs;
    private final Context appContext;

    public GuardSettings(Context context) {
        this.appContext = context.getApplicationContext();
        this.prefs = appContext.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_INITIALIZED, false)) {
            seedDefaults();
        }
    }

    private void seedDefaults() {
        List<BlockedRegion> list = new ArrayList<>();
${defaultRegionsCode}

        saveRegions(list);
        prefs.edit()
                .putBoolean(KEY_GLOBAL_ENABLED, ${config.globalEnabled})
                .putBoolean(KEY_PERSISTENT_NOTIFICATION, ${config.persistentNotification})
                .putBoolean(KEY_USE_MM, ${config.unit === 'mm'})
                .putInt(KEY_OVERLAY_ALPHA, ${overlayAlphaInt})
                .putBoolean(KEY_INITIALIZED, true)
                .apply();
    }

    public boolean isGlobalEnabled() {
        return prefs.getBoolean(KEY_GLOBAL_ENABLED, false);
    }

    public void setGlobalEnabled(boolean enabled) {
        prefs.edit().putBoolean(KEY_GLOBAL_ENABLED, enabled).apply();
    }

    public boolean isPersistentNotificationEnabled() {
        return prefs.getBoolean(KEY_PERSISTENT_NOTIFICATION, true);
    }

    public void setPersistentNotificationEnabled(boolean enabled) {
        prefs.edit().putBoolean(KEY_PERSISTENT_NOTIFICATION, enabled).apply();
    }

    public boolean isUsingMillimeters() {
        return prefs.getBoolean(KEY_USE_MM, true);
    }

    public void setUsingMillimeters(boolean useMm) {
        prefs.edit().putBoolean(KEY_USE_MM, useMm).apply();
    }

    public int getOverlayAlpha() {
        return prefs.getInt(KEY_OVERLAY_ALPHA, ${overlayAlphaInt});
    }

    public void setOverlayAlpha(int alpha) {
        int clamped = Math.max(10, Math.min(200, alpha));
        prefs.edit().putInt(KEY_OVERLAY_ALPHA, clamped).apply();
    }

    public List<BlockedRegion> getRegions() {
        String raw = prefs.getString(KEY_REGIONS_JSON, "[]");
        List<BlockedRegion> result = new ArrayList<>();
        Point screen = UnitConverter.getRealScreenSize(appContext);
        try {
            JSONArray array = new JSONArray(raw);
            for (int i = 0; i < array.length(); i++) {
                BlockedRegion region = BlockedRegion.fromJson(array.getJSONObject(i));
                region.clampToScreen(screen.x, screen.y);
                result.add(region);
            }
        } catch (JSONException ignored) {
            // If stored JSON is ever malformed, return empty list cleanly.
        }
        return result;
    }

    public void saveRegions(List<BlockedRegion> regions) {
        JSONArray array = new JSONArray();
        for (BlockedRegion region : regions) {
            try {
                array.put(region.toJson());
            } catch (JSONException ignored) {
                // Skip invalid region entry.
            }
        }
        prefs.edit().putString(KEY_REGIONS_JSON, array.toString()).apply();
    }

    public void upsertRegion(BlockedRegion updated) {
        List<BlockedRegion> all = getRegions();
        Point screen = UnitConverter.getRealScreenSize(appContext);
        updated.clampToScreen(screen.x, screen.y);

        boolean found = false;
        for (int i = 0; i < all.size(); i++) {
            if (all.get(i).id.equals(updated.id)) {
                all.set(i, updated);
                found = true;
                break;
            }
        }
        if (!found) {
            all.add(updated);
        }
        saveRegions(all);
    }

    public BlockedRegion findRegionById(String id) {
        if (id == null) return null;
        for (BlockedRegion region : getRegions()) {
            if (region.id.equals(id)) {
                return region;
            }
        }
        return null;
    }

    public void deleteRegion(String id) {
        List<BlockedRegion> all = getRegions();
        List<BlockedRegion> remaining = new ArrayList<>();
        for (BlockedRegion region : all) {
            if (!region.id.equals(id)) {
                remaining.add(region);
            }
        }
        saveRegions(remaining);
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/PermissionsHelper.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Checks overlay and Accessibility Service status and launches the exact Android 10 settings screens.',
      content: `package com.edgetouchguard.app;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.text.TextUtils;

public final class PermissionsHelper {
    private PermissionsHelper() {}

    public static boolean canDrawOverlays(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            return Settings.canDrawOverlays(context);
        }
        return true;
    }

    public static void openOverlaySettings(Context context) {
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            intent = new Intent(
                    Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + context.getPackageName())
            );
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
    }

    public static boolean isAccessibilityServiceEnabled(Context context) {
        String expected = new ComponentName(context, TouchGuardAccessibilityService.class)
                .flattenToString();
        String enabledServices = Settings.Secure.getString(
                context.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES
        );
        if (TextUtils.isEmpty(enabledServices)) {
            return false;
        }
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabledServices);
        while (splitter.hasNext()) {
            if (splitter.next().equalsIgnoreCase(expected)) {
                return true;
            }
        }
        return false;
    }

    public static void openAccessibilitySettings(Context context) {
        Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/TouchGuardOverlayService.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Foreground Service rendering multiple independent touch-consuming overlay rectangles with persistent notification controls.',
      content: `package com.edgetouchguard.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Point;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.IBinder;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

import java.util.ArrayList;
import java.util.List;

/**
 * Manages multiple WindowManager overlay rectangles that actively consume touch input
 * inside the user-selected screen coordinates while passing touches outside untouched.
 *
 * Known Android 10 (API 29) platform limitations:
 * - Overlays cannot intercept touches on the status bar, notification shade, or lock screen.
 * - System permission dialogs and package installers apply tapjacking protection
 *   (FLAG_WINDOW_IS_OBSCURED) and may refuse clicks while overlays are visible.
 *   Use the persistent notification toggle to pause quickly when installing apps or granting permissions.
 */
public class TouchGuardOverlayService extends Service {
    public static final String CHANNEL_ID = "edge_touch_guard_channel";
    public static final int NOTIFICATION_ID = 1042;

    public static final String ACTION_REFRESH = "com.edgetouchguard.app.ACTION_REFRESH";
    public static final String ACTION_STOP = "com.edgetouchguard.app.ACTION_STOP";

    private static final int FLAG_IMMUTABLE_COMPAT = 0x04000000; // PendingIntent.FLAG_IMMUTABLE on API 23+

    private WindowManager windowManager;
    private GuardSettings settings;
    private final List<View> activeOverlays = new ArrayList<>();
    private boolean isForeground = false;

    public static void syncWithSettings(Context context) {
        GuardSettings prefs = new GuardSettings(context);
        boolean shouldRun = (prefs.isGlobalEnabled() || prefs.isPersistentNotificationEnabled())
                && PermissionsHelper.canDrawOverlays(context);

        Intent intent = new Intent(context, TouchGuardOverlayService.class);
        if (shouldRun) {
            intent.setAction(ACTION_REFRESH);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent);
            } else {
                context.startService(intent);
            }
        } else {
            context.stopService(intent);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        windowManager = (WindowManager) getSystemService(WINDOW_SERVICE);
        settings = new GuardSettings(this);
        createNotificationChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_REFRESH;
        if (ACTION_STOP.equals(action)) {
            settings.setGlobalEnabled(false);
            removeAllOverlays();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (!PermissionsHelper.canDrawOverlays(this)) {
            removeAllOverlays();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        boolean globalOn = settings.isGlobalEnabled();
        boolean showNotif = settings.isPersistentNotificationEnabled();

        // Android 8+ requires calling startForeground promptly when started via startForegroundService.
        if (showNotif || globalOn) {
            Notification notification = buildNotification(globalOn);
            startForeground(NOTIFICATION_ID, notification);
            isForeground = true;
        } else {
            stopForegroundCompat();
        }

        if (globalOn) {
            rebuildOverlays();
        } else {
            removeAllOverlays();
        }

        return START_STICKY;
    }

    private void rebuildOverlays() {
        removeAllOverlays();
        if (windowManager == null) return;

        Point screen = UnitConverter.getRealScreenSize(this);
        List<BlockedRegion> regions = settings.getRegions();
        int alpha = settings.getOverlayAlpha();

        int windowType = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                : WindowManager.LayoutParams.TYPE_PHONE;

        // Deliberately omit FLAG_NOT_TOUCHABLE so these views absorb MotionEvents inside their bounds.
        int windowFlags = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL
                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN
                | WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS;

        for (BlockedRegion region : regions) {
            if (!region.enabled) continue;
            region.clampToScreen(screen.x, screen.y);

            View guardView = new View(this);
            GradientDrawable bg = new GradientDrawable();
            bg.setColor(Color.argb(alpha, 217, 119, 6));
            bg.setStroke(2, Color.argb(Math.min(255, alpha + 90), 180, 83, 9));
            guardView.setBackground(bg);
            guardView.setContentDescription(region.label);

            // Returning true consumes every DOWN/MOVE/UP event inside this rectangle.
            guardView.setOnTouchListener(new View.OnTouchListener() {
                @Override
                public boolean onTouch(View v, MotionEvent event) {
                    return true;
                }
            });

            WindowManager.LayoutParams params = new WindowManager.LayoutParams(
                    region.widthPx,
                    region.heightPx,
                    windowType,
                    windowFlags,
                    PixelFormat.TRANSLUCENT
            );
            params.gravity = Gravity.TOP | Gravity.START;
            params.x = region.xPx;
            params.y = region.yPx;

            try {
                windowManager.addView(guardView, params);
                activeOverlays.add(guardView);
            } catch (RuntimeException ignored) {
                // Can occur if overlay permission is revoked asynchronously.
            }
        }
    }

    private void removeAllOverlays() {
        if (windowManager == null) return;
        for (View view : activeOverlays) {
            try {
                windowManager.removeView(view);
            } catch (IllegalArgumentException ignored) {
                // View was already detached.
            }
        }
        activeOverlays.clear();
    }

    private Notification buildNotification(boolean globalOn) {
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent openPending = PendingIntent.getActivity(
                this,
                1,
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE_COMPAT
        );

        Intent toggleIntent = new Intent(this, OverlayActionReceiver.class);
        toggleIntent.setAction(OverlayActionReceiver.ACTION_TOGGLE_GUARD);
        PendingIntent togglePending = PendingIntent.getBroadcast(
                this,
                2,
                toggleIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE_COMPAT
        );

        Intent stopIntent = new Intent(this, OverlayActionReceiver.class);
        stopIntent.setAction(OverlayActionReceiver.ACTION_STOP_SERVICE);
        PendingIntent stopPending = PendingIntent.getBroadcast(
                this,
                3,
                stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | FLAG_IMMUTABLE_COMPAT
        );

        String title = globalOn
                ? getString(R.string.notif_title_active)
                : getString(R.string.notif_title_paused);
        int enabledCount = 0;
        for (BlockedRegion r : settings.getRegions()) {
            if (r.enabled) enabledCount++;
        }
        String text = globalOn
                ? getString(R.string.notif_text_active, enabledCount)
                : getString(R.string.notif_text_paused);

        String toggleLabel = globalOn
                ? getString(R.string.notif_action_turn_off)
                : getString(R.string.notif_action_turn_on);

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification_guard)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(openPending)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .addAction(0, toggleLabel, togglePending)
                .addAction(0, getString(R.string.notif_action_stop), stopPending)
                .build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    getString(R.string.notif_channel_name),
                    NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription(getString(R.string.notif_channel_desc));
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    private void stopForegroundCompat() {
        if (isForeground) {
            stopForeground(true);
            isForeground = false;
        }
    }

    @Override
    public void onDestroy() {
        removeAllOverlays();
        stopForegroundCompat();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/OverlayActionReceiver.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Handles quick-toggle ON/OFF and Stop button actions directly from the persistent notification.',
      content: `package com.edgetouchguard.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class OverlayActionReceiver extends BroadcastReceiver {
    public static final String ACTION_TOGGLE_GUARD = "com.edgetouchguard.app.ACTION_TOGGLE_GUARD";
    public static final String ACTION_STOP_SERVICE = "com.edgetouchguard.app.ACTION_STOP_SERVICE";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        GuardSettings settings = new GuardSettings(context);

        if (ACTION_TOGGLE_GUARD.equals(intent.getAction())) {
            boolean next = !settings.isGlobalEnabled();
            settings.setGlobalEnabled(next);
            TouchGuardOverlayService.syncWithSettings(context);
        } else if (ACTION_STOP_SERVICE.equals(intent.getAction())) {
            settings.setGlobalEnabled(false);
            settings.setPersistentNotificationEnabled(false);
            // Calling stopService avoids Android 8+ startForegroundService timeout crashes.
            context.stopService(new Intent(context, TouchGuardOverlayService.class));
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/TouchGuardAccessibilityService.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Optional companion Accessibility Service that monitors screen window transitions and refreshes overlay bounds.',
      content: `package com.edgetouchguard.app;

import android.accessibilityservice.AccessibilityService;
import android.content.res.Configuration;
import android.view.accessibility.AccessibilityEvent;

/**
 * Optional companion AccessibilityService.
 *
 * Honest API scope note for Android 10 (API 29):
 * - AccessibilityService alone CANNOT reliably swallow arbitrary dead-zone touch rectangles
 *   across all apps without overlay windows.
 * - Actual touch blocking in this app is performed by TouchGuardOverlayService using
 *   TYPE_APPLICATION_OVERLAY views.
 * - This service is optional and listens only for window state / configuration changes
 *   so overlays stay aligned after orientation changes.
 */
public class TouchGuardAccessibilityService extends AccessibilityService {

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        TouchGuardOverlayService.syncWithSettings(this);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // No screen text or user content is read, stored, or transmitted.
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        TouchGuardOverlayService.syncWithSettings(this);
    }

    @Override
    public void onInterrupt() {
        // Required override; no active speech or gesture synthesis to interrupt.
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/BootReceiver.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Restores the overlay guard after device reboot only when the user left it enabled.',
      content: `package com.edgetouchguard.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            GuardSettings settings = new GuardSettings(context);
            if ((settings.isGlobalEnabled() || settings.isPersistentNotificationEnabled())
                    && PermissionsHelper.canDrawOverlays(context)) {
                TouchGuardOverlayService.syncWithSettings(context);
            }
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/RegionEditorView.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Custom Java touch View supporting dragging, 4-corner resizing, and live mm/px dimension readouts.',
      content: `package com.edgetouchguard.app;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.util.AttributeSet;
import android.util.DisplayMetrics;
import android.view.MotionEvent;
import android.view.View;

import java.util.Locale;

public class RegionEditorView extends View {
    public interface OnRegionChangedListener {
        void onRegionChanged(int xPx, int yPx, int widthPx, int heightPx);
    }

    private static final int MODE_NONE = 0;
    private static final int MODE_MOVE = 1;
    private static final int MODE_RESIZE_TL = 2;
    private static final int MODE_RESIZE_TR = 3;
    private static final int MODE_RESIZE_BL = 4;
    private static final int MODE_RESIZE_BR = 5;

    private final RectF rect = new RectF(100, 300, 360, 1200);
    private final Paint fillPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint borderPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint handlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint labelPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint labelBgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    private boolean useMm = true;
    private int dragMode = MODE_NONE;
    private float lastX;
    private float lastY;
    private float handleRadius = 28f;
    private OnRegionChangedListener listener;

    public RegionEditorView(Context context) {
        super(context);
        init();
    }

    public RegionEditorView(Context context, AttributeSet attrs) {
        super(context, attrs);
        init();
    }

    private void init() {
        fillPaint.setColor(Color.argb(95, 29, 78, 216));
        fillPaint.setStyle(Paint.Style.FILL);

        borderPaint.setColor(Color.rgb(29, 78, 216));
        borderPaint.setStyle(Paint.Style.STROKE);
        borderPaint.setStrokeWidth(5f);

        handlePaint.setColor(Color.WHITE);
        handlePaint.setStyle(Paint.Style.FILL);

        labelPaint.setColor(Color.WHITE);
        labelPaint.setTextSize(34f);

        labelBgPaint.setColor(Color.argb(215, 17, 24, 39));
        labelBgPaint.setStyle(Paint.Style.FILL);
    }

    public void setRegion(int xPx, int yPx, int widthPx, int heightPx, boolean useMm) {
        this.useMm = useMm;
        rect.set(xPx, yPx, xPx + widthPx, yPx + heightPx);
        invalidate();
    }

    public void setOnRegionChangedListener(OnRegionChangedListener listener) {
        this.listener = listener;
    }

    public int getRegionX() { return Math.round(rect.left); }
    public int getRegionY() { return Math.round(rect.top); }
    public int getRegionWidth() { return Math.round(rect.width()); }
    public int getRegionHeight() { return Math.round(rect.height()); }

    @Override
    protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        canvas.drawColor(Color.argb(110, 15, 23, 42));
        canvas.drawRect(rect, fillPaint);
        canvas.drawRect(rect, borderPaint);

        drawHandle(canvas, rect.left, rect.top);
        drawHandle(canvas, rect.right, rect.top);
        drawHandle(canvas, rect.left, rect.bottom);
        drawHandle(canvas, rect.right, rect.bottom);

        DisplayMetrics dm = UnitConverter.getRealDisplayMetrics(getContext());
        String dims;
        if (useMm) {
            dims = String.format(
                    Locale.US,
                    "%.1f x %.1f mm",
                    UnitConverter.pxToMmX(getRegionWidth(), dm),
                    UnitConverter.pxToMmY(getRegionHeight(), dm)
            );
        } else {
            dims = getRegionWidth() + " x " + getRegionHeight() + " px";
        }

        float textW = labelPaint.measureText(dims);
        float bx = Math.max(16f, Math.min(rect.centerX() - textW / 2f - 16f, getWidth() - textW - 48f));
        float by = Math.max(80f, rect.top - 72f);
        canvas.drawRoundRect(bx, by, bx + textW + 32f, by + 56f, 10f, 10f, labelBgPaint);
        canvas.drawText(dims, bx + 16f, by + 40f, labelPaint);
    }

    private void drawHandle(Canvas canvas, float cx, float cy) {
        canvas.drawCircle(cx, cy, handleRadius, handlePaint);
        canvas.drawCircle(cx, cy, handleRadius, borderPaint);
    }

    private boolean near(float x, float y, float tx, float ty) {
        float dx = x - tx;
        float dy = y - ty;
        return (dx * dx + dy * dy) <= (handleRadius * 2.2f) * (handleRadius * 2.2f);
    }

    @Override
    public boolean onTouchEvent(MotionEvent event) {
        float x = event.getX();
        float y = event.getY();
        float minSize = 48f;

        switch (event.getActionMasked()) {
            case MotionEvent.ACTION_DOWN:
                lastX = x;
                lastY = y;
                if (near(x, y, rect.left, rect.top)) dragMode = MODE_RESIZE_TL;
                else if (near(x, y, rect.right, rect.top)) dragMode = MODE_RESIZE_TR;
                else if (near(x, y, rect.left, rect.bottom)) dragMode = MODE_RESIZE_BL;
                else if (near(x, y, rect.right, rect.bottom)) dragMode = MODE_RESIZE_BR;
                else if (rect.contains(x, y)) dragMode = MODE_MOVE;
                else {
                    dragMode = MODE_RESIZE_BR;
                    rect.set(x, y, Math.min(getWidth(), x + minSize), Math.min(getHeight(), y + minSize));
                }
                invalidate();
                return true;

            case MotionEvent.ACTION_MOVE:
                float dx = x - lastX;
                float dy = y - lastY;
                lastX = x;
                lastY = y;

                if (dragMode == MODE_MOVE) {
                    float w = rect.width();
                    float h = rect.height();
                    rect.left = Math.max(0, Math.min(rect.left + dx, getWidth() - w));
                    rect.top = Math.max(0, Math.min(rect.top + dy, getHeight() - h));
                    rect.right = rect.left + w;
                    rect.bottom = rect.top + h;
                } else if (dragMode == MODE_RESIZE_TL) {
                    rect.left = Math.max(0, Math.min(x, rect.right - minSize));
                    rect.top = Math.max(0, Math.min(y, rect.bottom - minSize));
                } else if (dragMode == MODE_RESIZE_TR) {
                    rect.right = Math.min(getWidth(), Math.max(x, rect.left + minSize));
                    rect.top = Math.max(0, Math.min(y, rect.bottom - minSize));
                } else if (dragMode == MODE_RESIZE_BL) {
                    rect.left = Math.max(0, Math.min(x, rect.right - minSize));
                    rect.bottom = Math.min(getHeight(), Math.max(y, rect.top + minSize));
                } else if (dragMode == MODE_RESIZE_BR) {
                    rect.right = Math.min(getWidth(), Math.max(x, rect.left + minSize));
                    rect.bottom = Math.min(getHeight(), Math.max(y, rect.top + minSize));
                }

                if (listener != null) {
                    listener.onRegionChanged(getRegionX(), getRegionY(), getRegionWidth(), getRegionHeight());
                }
                invalidate();
                return true;

            case MotionEvent.ACTION_UP:
            case MotionEvent.ACTION_CANCEL:
                dragMode = MODE_NONE;
                return true;
        }
        return super.onTouchEvent(event);
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/RegionPickerActivity.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Fullscreen activity allowing users to draw, drag, resize, and save any rectangular blocked area.',
      content: `package com.edgetouchguard.app;

import android.graphics.Point;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.View;
import android.widget.Button;
import android.widget.TextView;

import androidx.appcompat.app.AppCompatActivity;

import java.util.Locale;
import java.util.UUID;

public class RegionPickerActivity extends AppCompatActivity {
    public static final String EXTRA_REGION_ID = "region_id";

    private GuardSettings settings;
    private RegionEditorView editorView;
    private TextView readoutText;
    private BlockedRegion editingRegion;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_region_picker);

        settings = new GuardSettings(this);
        editorView = findViewById(R.id.regionEditorView);
        readoutText = findViewById(R.id.textPickerReadout);
        Button btnSave = findViewById(R.id.btnSaveRegion);
        Button btnCancel = findViewById(R.id.btnCancelRegion);

        String regionId = getIntent().getStringExtra(EXTRA_REGION_ID);
        editingRegion = settings.findRegionById(regionId);

        Point screen = UnitConverter.getRealScreenSize(this);
        DisplayMetrics dm = UnitConverter.getRealDisplayMetrics(this);

        if (editingRegion == null) {
            int defaultW = UnitConverter.mmToPxX(14f, dm);
            int defaultH = UnitConverter.mmToPxY(32f, dm);
            editingRegion = new BlockedRegion(
                    UUID.randomUUID().toString(),
                    "Custom Zone " + (settings.getRegions().size() + 1),
                    Math.max(0, (screen.x - defaultW) / 2),
                    Math.max(0, (screen.y - defaultH) / 2),
                    defaultW,
                    defaultH,
                    true
            );
        }

        editorView.setRegion(
                editingRegion.xPx,
                editingRegion.yPx,
                editingRegion.widthPx,
                editingRegion.heightPx,
                settings.isUsingMillimeters()
        );
        updateReadout(editingRegion.xPx, editingRegion.yPx, editingRegion.widthPx, editingRegion.heightPx);

        editorView.setOnRegionChangedListener(new RegionEditorView.OnRegionChangedListener() {
            @Override
            public void onRegionChanged(int xPx, int yPx, int widthPx, int heightPx) {
                updateReadout(xPx, yPx, widthPx, heightPx);
            }
        });

        btnCancel.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                finish();
            }
        });

        btnSave.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                editingRegion.xPx = editorView.getRegionX();
                editingRegion.yPx = editorView.getRegionY();
                editingRegion.widthPx = editorView.getRegionWidth();
                editingRegion.heightPx = editorView.getRegionHeight();
                settings.upsertRegion(editingRegion);
                TouchGuardOverlayService.syncWithSettings(RegionPickerActivity.this);
                finish();
            }
        });
    }

    private void updateReadout(int x, int y, int w, int h) {
        DisplayMetrics dm = UnitConverter.getRealDisplayMetrics(this);
        if (settings.isUsingMillimeters()) {
            readoutText.setText(String.format(
                    Locale.US,
                    "X %.1f · Y %.1f · W %.1f · H %.1f mm",
                    UnitConverter.pxToMmX(x, dm),
                    UnitConverter.pxToMmY(y, dm),
                    UnitConverter.pxToMmX(w, dm),
                    UnitConverter.pxToMmY(h, dm)
            ));
        } else {
            readoutText.setText(String.format(
                    Locale.US,
                    "X %d · Y %d · W %d · H %d px",
                    x, y, w, h
            ));
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/RegionAdapter.java',
      category: 'Java Source',
      language: 'java',
      summary: 'RecyclerView adapter displaying each blocked rectangle with enable switch, edit, and delete controls.',
      content: `package com.edgetouchguard.app;

import android.content.Context;
import android.util.DisplayMetrics;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.Switch;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;
import java.util.Locale;

public class RegionAdapter extends RecyclerView.Adapter<RegionAdapter.ViewHolder> {
    public interface RegionActionListener {
        void onToggle(BlockedRegion region, boolean enabled);
        void onEditNumeric(BlockedRegion region);
        void onEditVisual(BlockedRegion region);
        void onDelete(BlockedRegion region);
    }

    private final List<BlockedRegion> items;
    private final boolean useMm;
    private final DisplayMetrics metrics;
    private final RegionActionListener listener;

    public RegionAdapter(
            Context context,
            List<BlockedRegion> items,
            boolean useMm,
            RegionActionListener listener) {
        this.items = items;
        this.useMm = useMm;
        this.metrics = UnitConverter.getRealDisplayMetrics(context);
        this.listener = listener;
    }

    @NonNull
    @Override
    public ViewHolder onCreateViewHolder(@NonNull ViewGroup parent, int viewType) {
        View view = LayoutInflater.from(parent.getContext())
                .inflate(R.layout.item_blocked_region, parent, false);
        return new ViewHolder(view);
    }

    @Override
    public void onBindViewHolder(@NonNull ViewHolder holder, int position) {
        final BlockedRegion region = items.get(position);
        holder.title.setText(region.label);

        if (useMm) {
            holder.dimensions.setText(String.format(
                    Locale.US,
                    "X %.1f · Y %.1f · %.1f × %.1f mm",
                    UnitConverter.pxToMmX(region.xPx, metrics),
                    UnitConverter.pxToMmY(region.yPx, metrics),
                    UnitConverter.pxToMmX(region.widthPx, metrics),
                    UnitConverter.pxToMmY(region.heightPx, metrics)
            ));
        } else {
            holder.dimensions.setText(String.format(
                    Locale.US,
                    "X %d · Y %d · %d × %d px",
                    region.xPx, region.yPx, region.widthPx, region.heightPx
            ));
        }

        holder.enabledSwitch.setOnCheckedChangeListener(null);
        holder.enabledSwitch.setChecked(region.enabled);
        holder.enabledSwitch.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                listener.onToggle(region, isChecked);
            }
        });

        holder.btnVisual.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                listener.onEditVisual(region);
            }
        });

        holder.btnNumeric.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                listener.onEditNumeric(region);
            }
        });

        holder.btnDelete.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                listener.onDelete(region);
            }
        });
    }

    @Override
    public int getItemCount() {
        return items.size();
    }

    static class ViewHolder extends RecyclerView.ViewHolder {
        final TextView title;
        final TextView dimensions;
        final Switch enabledSwitch;
        final Button btnVisual;
        final Button btnNumeric;
        final Button btnDelete;

        ViewHolder(@NonNull View itemView) {
            super(itemView);
            title = itemView.findViewById(R.id.textRegionTitle);
            dimensions = itemView.findViewById(R.id.textRegionDims);
            enabledSwitch = itemView.findViewById(R.id.switchRegionEnabled);
            btnVisual = itemView.findViewById(R.id.btnEditVisual);
            btnNumeric = itemView.findViewById(R.id.btnEditNumeric);
            btnDelete = itemView.findViewById(R.id.btnDeleteRegion);
        }
    }
}
`,
    },
    {
      path: 'app/src/main/java/com/edgetouchguard/app/MainActivity.java',
      category: 'Java Source',
      language: 'java',
      summary: 'Main control screen: global toggle, persistent notification toggle, mm/px units, permission checks, and region editor.',
      content: `package com.edgetouchguard.app;

import android.content.DialogInterface;
import android.content.Intent;
import android.os.Bundle;
import android.util.DisplayMetrics;
import android.view.LayoutInflater;
import android.view.View;
import android.widget.Button;
import android.widget.CompoundButton;
import android.widget.EditText;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.recyclerview.widget.LinearLayoutManager;
import androidx.recyclerview.widget.RecyclerView;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

public class MainActivity extends AppCompatActivity {
    private GuardSettings settings;
    private Switch switchGlobal;
    private Switch switchPersistentNotif;
    private RadioGroup radioUnits;
    private RadioButton radioMm;
    private RadioButton radioPx;
    private TextView textOverlayStatus;
    private TextView textAccessibilityStatus;
    private RecyclerView recyclerRegions;
    private boolean syncingUi = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        settings = new GuardSettings(this);

        switchGlobal = findViewById(R.id.switchGlobalGuard);
        switchPersistentNotif = findViewById(R.id.switchPersistentNotification);
        radioUnits = findViewById(R.id.radioGroupUnits);
        radioMm = findViewById(R.id.radioUnitMm);
        radioPx = findViewById(R.id.radioUnitPx);
        textOverlayStatus = findViewById(R.id.textOverlayPermissionStatus);
        textAccessibilityStatus = findViewById(R.id.textAccessibilityPermissionStatus);
        recyclerRegions = findViewById(R.id.recyclerRegions);
        recyclerRegions.setLayoutManager(new LinearLayoutManager(this));

        Button btnGrantOverlay = findViewById(R.id.btnGrantOverlay);
        Button btnGrantAccessibility = findViewById(R.id.btnGrantAccessibility);
        Button btnExplainLimits = findViewById(R.id.btnExplainLimitations);
        Button btnAddVisual = findViewById(R.id.btnAddRegionVisual);
        Button btnAddManual = findViewById(R.id.btnAddRegionManual);

        switchGlobal.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                if (syncingUi) return;
                if (isChecked && !PermissionsHelper.canDrawOverlays(MainActivity.this)) {
                    syncingUi = true;
                    switchGlobal.setChecked(false);
                    syncingUi = false;
                    Toast.makeText(
                            MainActivity.this,
                            R.string.toast_overlay_required,
                            Toast.LENGTH_LONG
                    ).show();
                    PermissionsHelper.openOverlaySettings(MainActivity.this);
                    return;
                }
                settings.setGlobalEnabled(isChecked);
                TouchGuardOverlayService.syncWithSettings(MainActivity.this);
            }
        });

        switchPersistentNotif.setOnCheckedChangeListener(new CompoundButton.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(CompoundButton buttonView, boolean isChecked) {
                if (syncingUi) return;
                settings.setPersistentNotificationEnabled(isChecked);
                TouchGuardOverlayService.syncWithSettings(MainActivity.this);
            }
        });

        radioUnits.setOnCheckedChangeListener(new RadioGroup.OnCheckedChangeListener() {
            @Override
            public void onCheckedChanged(RadioGroup group, int checkedId) {
                if (syncingUi) return;
                boolean useMm = checkedId == R.id.radioUnitMm;
                settings.setUsingMillimeters(useMm);
                renderRegions();
            }
        });

        btnGrantOverlay.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                PermissionsHelper.openOverlaySettings(MainActivity.this);
            }
        });

        btnGrantAccessibility.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                PermissionsHelper.openAccessibilitySettings(MainActivity.this);
            }
        });

        btnExplainLimits.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showLimitationsDialog();
            }
        });

        btnAddVisual.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                startActivity(new Intent(MainActivity.this, RegionPickerActivity.class));
            }
        });

        btnAddManual.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                showNumericEditorDialog(null);
            }
        });
    }

    @Override
    protected void onResume() {
        super.onResume();
        syncUiState();
        TouchGuardOverlayService.syncWithSettings(this);
    }

    private void syncUiState() {
        boolean hasOverlay = PermissionsHelper.canDrawOverlays(this);
        boolean hasAccessibility = PermissionsHelper.isAccessibilityServiceEnabled(this);

        textOverlayStatus.setText(hasOverlay
                ? getString(R.string.status_granted_overlay)
                : getString(R.string.status_missing_overlay));

        textAccessibilityStatus.setText(hasAccessibility
                ? getString(R.string.status_enabled_accessibility)
                : getString(R.string.status_optional_accessibility));

        syncingUi = true;
        switchGlobal.setChecked(settings.isGlobalEnabled() && hasOverlay);
        switchPersistentNotif.setChecked(settings.isPersistentNotificationEnabled());

        if (settings.isUsingMillimeters()) {
            radioMm.setChecked(true);
        } else {
            radioPx.setChecked(true);
        }
        syncingUi = false;

        renderRegions();
    }

    private void renderRegions() {
        List<BlockedRegion> regions = settings.getRegions();
        RegionAdapter adapter = new RegionAdapter(
                this,
                regions,
                settings.isUsingMillimeters(),
                new RegionAdapter.RegionActionListener() {
                    @Override
                    public void onToggle(BlockedRegion region, boolean enabled) {
                        region.enabled = enabled;
                        settings.upsertRegion(region);
                        TouchGuardOverlayService.syncWithSettings(MainActivity.this);
                    }

                    @Override
                    public void onEditNumeric(BlockedRegion region) {
                        showNumericEditorDialog(region);
                    }

                    @Override
                    public void onEditVisual(BlockedRegion region) {
                        Intent intent = new Intent(MainActivity.this, RegionPickerActivity.class);
                        intent.putExtra(RegionPickerActivity.EXTRA_REGION_ID, region.id);
                        startActivity(intent);
                    }

                    @Override
                    public void onDelete(BlockedRegion region) {
                        settings.deleteRegion(region.id);
                        renderRegions();
                        TouchGuardOverlayService.syncWithSettings(MainActivity.this);
                    }
                }
        );
        recyclerRegions.setAdapter(adapter);
    }

    private void showNumericEditorDialog(final BlockedRegion existing) {
        View view = LayoutInflater.from(this).inflate(R.layout.dialog_region_dimensions, null);
        final EditText inputLabel = view.findViewById(R.id.inputRegionLabel);
        final EditText inputX = view.findViewById(R.id.inputRegionX);
        final EditText inputY = view.findViewById(R.id.inputRegionY);
        final EditText inputW = view.findViewById(R.id.inputRegionW);
        final EditText inputH = view.findViewById(R.id.inputRegionH);
        TextView unitHint = view.findViewById(R.id.textDialogUnitHint);

        final boolean useMm = settings.isUsingMillimeters();
        final DisplayMetrics dm = UnitConverter.getRealDisplayMetrics(this);
        unitHint.setText(useMm
                ? getString(R.string.dialog_unit_mm)
                : getString(R.string.dialog_unit_px));

        if (existing != null) {
            inputLabel.setText(existing.label);
            if (useMm) {
                inputX.setText(String.format(Locale.US, "%.1f", UnitConverter.pxToMmX(existing.xPx, dm)));
                inputY.setText(String.format(Locale.US, "%.1f", UnitConverter.pxToMmY(existing.yPx, dm)));
                inputW.setText(String.format(Locale.US, "%.1f", UnitConverter.pxToMmX(existing.widthPx, dm)));
                inputH.setText(String.format(Locale.US, "%.1f", UnitConverter.pxToMmY(existing.heightPx, dm)));
            } else {
                inputX.setText(String.valueOf(existing.xPx));
                inputY.setText(String.valueOf(existing.yPx));
                inputW.setText(String.valueOf(existing.widthPx));
                inputH.setText(String.valueOf(existing.heightPx));
            }
        } else {
            inputLabel.setText("Edge Zone " + (settings.getRegions().size() + 1));
            inputX.setText("0");
            inputY.setText(useMm ? "12.0" : "200");
            inputW.setText(useMm ? "4.5" : "80");
            inputH.setText(useMm ? "90.0" : "1500");
        }

        new AlertDialog.Builder(this)
                .setTitle(existing == null ? R.string.dialog_add_title : R.string.dialog_edit_title)
                .setView(view)
                .setPositiveButton(R.string.action_save, new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        float vx = parseFloat(inputX.getText().toString(), 0f);
                        float vy = parseFloat(inputY.getText().toString(), 0f);
                        float vw = parseFloat(inputW.getText().toString(), useMm ? 5f : 80f);
                        float vh = parseFloat(inputH.getText().toString(), useMm ? 30f : 400f);

                        int xPx = useMm ? UnitConverter.mmToPxX(vx, dm) : Math.round(vx);
                        int yPx = useMm ? UnitConverter.mmToPxY(vy, dm) : Math.round(vy);
                        int wPx = useMm ? UnitConverter.mmToPxX(vw, dm) : Math.round(vw);
                        int hPx = useMm ? UnitConverter.mmToPxY(vh, dm) : Math.round(vh);

                        String label = inputLabel.getText().toString().trim();
                        if (label.isEmpty()) label = "Blocked Zone";

                        BlockedRegion target = existing != null
                                ? existing
                                : new BlockedRegion(UUID.randomUUID().toString(), label, xPx, yPx, wPx, hPx, true);
                        target.label = label;
                        target.xPx = xPx;
                        target.yPx = yPx;
                        target.widthPx = wPx;
                        target.heightPx = hPx;

                        settings.upsertRegion(target);
                        renderRegions();
                        TouchGuardOverlayService.syncWithSettings(MainActivity.this);
                    }
                })
                .setNegativeButton(R.string.action_cancel, null)
                .show();
    }

    private void showLimitationsDialog() {
        new AlertDialog.Builder(this)
                .setTitle(R.string.limits_dialog_title)
                .setMessage(R.string.limits_dialog_body)
                .setPositiveButton(R.string.action_ok, null)
                .show();
    }

    private float parseFloat(String raw, float fallback) {
        try {
            return Float.parseFloat(raw.trim());
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }
}
`,
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Main screen layout with global switches, permission cards, unit selector, and blocked regions list.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<ScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/surface_bg">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="16dp">

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="@string/app_name"
            android:textColor="@color/ink_primary"
            android:textSize="24sp"
            android:textStyle="bold" />

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:text="@string/app_subtitle"
            android:textColor="@color/ink_secondary"
            android:textSize="14sp" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:background="@color/card_bg"
            android:orientation="vertical"
            android:padding="16dp">

            <Switch
                android:id="@+id/switchGlobalGuard"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:minHeight="48dp"
                android:text="@string/label_global_toggle"
                android:textColor="@color/ink_primary"
                android:textSize="16sp" />

            <Switch
                android:id="@+id/switchPersistentNotification"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:minHeight="48dp"
                android:text="@string/label_notification_toggle"
                android:textColor="@color/ink_primary"
                android:textSize="15sp" />

            <RadioGroup
                android:id="@+id/radioGroupUnits"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="8dp"
                android:orientation="horizontal">

                <RadioButton
                    android:id="@+id/radioUnitMm"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginEnd="20dp"
                    android:text="@string/unit_mm" />

                <RadioButton
                    android:id="@+id/radioUnitPx"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/unit_px" />
            </RadioGroup>
        </LinearLayout>

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:background="@color/card_bg"
            android:orientation="vertical"
            android:padding="16dp">

            <TextView
                android:id="@+id/textOverlayPermissionStatus"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:text="@string/status_missing_overlay"
                android:textColor="@color/ink_primary"
                android:textSize="14sp" />

            <Button
                android:id="@+id/btnGrantOverlay"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="6dp"
                android:text="@string/action_open_overlay_settings" />

            <TextView
                android:id="@+id/textAccessibilityPermissionStatus"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="12dp"
                android:text="@string/status_optional_accessibility"
                android:textColor="@color/ink_secondary"
                android:textSize="14sp" />

            <Button
                android:id="@+id/btnGrantAccessibility"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="6dp"
                android:text="@string/action_open_accessibility_settings" />

            <Button
                android:id="@+id/btnExplainLimitations"
                style="?android:attr/borderlessButtonStyle"
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:text="@string/action_view_limits"
                android:textColor="@color/accent_blue" />
        </LinearLayout>

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:orientation="horizontal">

            <Button
                android:id="@+id/btnAddRegionVisual"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginEnd="6dp"
                android:layout_weight="1"
                android:text="@string/action_draw_region" />

            <Button
                android:id="@+id/btnAddRegionManual"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:layout_weight="1"
                android:text="@string/action_add_manual" />
        </LinearLayout>

        <androidx.recyclerview.widget.RecyclerView
            android:id="@+id/recyclerRegions"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:nestedScrollingEnabled="false" />

    </LinearLayout>
</ScrollView>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_region_picker.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Fullscreen interactive drag-and-resize region picker layout.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<FrameLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="match_parent">

    <com.edgetouchguard.app.RegionEditorView
        android:id="@+id/regionEditorView"
        android:layout_width="match_parent"
        android:layout_height="match_parent" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_gravity="bottom"
        android:background="#E6111827"
        android:orientation="vertical"
        android:padding="16dp">

        <TextView
            android:id="@+id/textPickerReadout"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:textColor="#FFFFFF"
            android:textSize="14sp" />

        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="10dp"
            android:orientation="horizontal">

            <Button
                android:id="@+id/btnCancelRegion"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginEnd="6dp"
                android:layout_weight="1"
                android:text="@string/action_cancel" />

            <Button
                android:id="@+id/btnSaveRegion"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:layout_weight="1"
                android:text="@string/action_save" />
        </LinearLayout>
    </LinearLayout>
</FrameLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/item_blocked_region.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Row layout for each configured blocked rectangle in MainActivity.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:layout_marginBottom="8dp"
    android:background="@color/card_bg"
    android:orientation="vertical"
    android:padding="12dp">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:gravity="center_vertical"
        android:orientation="horizontal">

        <LinearLayout
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_weight="1"
            android:orientation="vertical">

            <TextView
                android:id="@+id/textRegionTitle"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:textColor="@color/ink_primary"
                android:textSize="15sp"
                android:textStyle="bold" />

            <TextView
                android:id="@+id/textRegionDims"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:layout_marginTop="2dp"
                android:textColor="@color/ink_secondary"
                android:textSize="13sp" />
        </LinearLayout>

        <Switch
            android:id="@+id/switchRegionEnabled"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:orientation="horizontal">

        <Button
            android:id="@+id/btnEditVisual"
            style="?android:attr/borderlessButtonStyle"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="@string/action_drag"
            android:textColor="@color/accent_blue" />

        <Button
            android:id="@+id/btnEditNumeric"
            style="?android:attr/borderlessButtonStyle"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="@string/action_size"
            android:textColor="@color/accent_blue" />

        <Button
            android:id="@+id/btnDeleteRegion"
            style="?android:attr/borderlessButtonStyle"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="@string/action_delete"
            android:textColor="@color/ink_secondary" />
    </LinearLayout>
</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/dialog_region_dimensions.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Numeric input dialog allowing exact width, height, X, and Y values in mm or pixels.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:orientation="vertical"
    android:padding="20dp">

    <TextView
        android:id="@+id/textDialogUnitHint"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:textColor="@color/ink_secondary"
        android:textSize="13sp" />

    <EditText
        android:id="@+id/inputRegionLabel"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:hint="@string/hint_label"
        android:inputType="textCapWords" />

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:orientation="horizontal">

        <EditText
            android:id="@+id/inputRegionX"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginEnd="6dp"
            android:layout_weight="1"
            android:hint="X"
            android:inputType="numberDecimal" />

        <EditText
            android:id="@+id/inputRegionY"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="6dp"
            android:layout_weight="1"
            android:hint="Y"
            android:inputType="numberDecimal" />
    </LinearLayout>

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:orientation="horizontal">

        <EditText
            android:id="@+id/inputRegionW"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginEnd="6dp"
            android:layout_weight="1"
            android:hint="Width"
            android:inputType="numberDecimal" />

        <EditText
            android:id="@+id/inputRegionH"
            android:layout_width="0dp"
            android:layout_height="wrap_content"
            android:layout_marginStart="6dp"
            android:layout_weight="1"
            android:hint="Height"
            android:inputType="numberDecimal" />
    </LinearLayout>
</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/xml/accessibility_service_config.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Minimal privacy-respecting Accessibility Service metadata (no content retrieval).',
      content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:canRetrieveWindowContent="false"
    android:description="@string/accessibility_service_description"
    android:notificationTimeout="250" />
`,
    },
    {
      path: 'app/src/main/res/drawable/ic_shield_guard.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Vector launcher icon representing screen edge touch protection.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="48dp"
    android:height="48dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#1D4ED8"
        android:pathData="M12,2L4,5v6.09c0,5.05 3.41,9.76 8,10.91 4.59,-1.15 8,-5.86 8,-10.91V5l-8,-3z" />
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M7,7h2v10H7zM15,7h2v10h-2z" />
</vector>
`,
    },
    {
      path: 'app/src/main/res/drawable/ic_notification_guard.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'Monochrome status-bar vector icon for the persistent foreground notification.',
      content: `<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="24dp"
    android:height="24dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <path
        android:fillColor="#FFFFFF"
        android:pathData="M5,4h3v16H5zM16,4h3v16h-3zM10,9h4v6h-4z" />
</vector>
`,
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'App color tokens matching the clean neutral UI.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="surface_bg">#F6F7F9</color>
    <color name="card_bg">#FFFFFF</color>
    <color name="ink_primary">#111827</color>
    <color name="ink_secondary">#4B5563</color>
    <color name="accent_blue">#1D4ED8</color>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/styles.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'AppTheme and translucent fullscreen PickerTheme.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/accent_blue</item>
        <item name="colorPrimaryDark">#1E3A8A</item>
        <item name="colorAccent">@color/accent_blue</item>
    </style>

    <style name="PickerTheme" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowIsTranslucent">true</item>
        <item name="android:windowBackground">@android:color/transparent</item>
        <item name="android:windowFullscreen">true</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      category: 'XML Resources',
      language: 'xml',
      summary: 'UI copy, notification strings, and honest Android 10 permission explanations.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">Edge Touch Guard</string>
    <string name="app_subtitle">Block accidental touches in selected screen areas on Android 10.</string>
    <string name="picker_title">Select Blocked Area</string>

    <string name="label_global_toggle">Touch Blocking Active</string>
    <string name="label_notification_toggle">Persistent Notification Toggle</string>
    <string name="unit_mm">Millimeters (mm)</string>
    <string name="unit_px">Pixels (px)</string>

    <string name="status_granted_overlay">Overlay Permission: Granted (required)</string>
    <string name="status_missing_overlay">Overlay Permission: Not granted (required to block touches)</string>
    <string name="status_enabled_accessibility">Accessibility Service: Enabled (optional companion)</string>
    <string name="status_optional_accessibility">Accessibility Service: Optional (not enabled)</string>

    <string name="action_open_overlay_settings">Open Overlay Settings</string>
    <string name="action_open_accessibility_settings">Open Accessibility Settings</string>
    <string name="action_view_limits">Read Android 10 Permissions &amp; Limits</string>
    <string name="action_draw_region">Draw Region</string>
    <string name="action_add_manual">Add by Size</string>
    <string name="action_drag">Drag</string>
    <string name="action_size">Size</string>
    <string name="action_delete">Delete</string>
    <string name="action_save">Save</string>
    <string name="action_cancel">Cancel</string>
    <string name="action_ok">Got it</string>

    <string name="hint_label">Zone name</string>
    <string name="dialog_add_title">Add Blocked Region</string>
    <string name="dialog_edit_title">Edit Blocked Region</string>
    <string name="dialog_unit_mm">Enter values in physical millimeters (mm).</string>
    <string name="dialog_unit_px">Enter values in screen pixels (px).</string>

    <string name="toast_overlay_required">Grant Display over other apps permission first.</string>

    <string name="notif_channel_name">Edge Touch Guard Controls</string>
    <string name="notif_channel_desc">Keeps selected touch-blocking overlays active and provides a quick ON/OFF toggle.</string>
    <string name="notif_title_active">Edge Touch Guard is ON</string>
    <string name="notif_title_paused">Edge Touch Guard is paused</string>
    <string name="notif_text_active">%1$d blocked area(s) active. Tap Turn Off to pause for system dialogs.</string>
    <string name="notif_text_paused">Overlays are hidden. Tap Turn On to resume protection.</string>
    <string name="notif_action_turn_off">Turn Off</string>
    <string name="notif_action_turn_on">Turn On</string>
    <string name="notif_action_stop">Stop</string>

    <string name="accessibility_service_label">Edge Touch Guard Orientation Companion</string>
    <string name="accessibility_service_description">Optional helper that detects orientation changes to keep touch-blocking overlays aligned. Reads no screen text. Cannot bypass Android lock screen or system dialog protections.</string>

    <string name="limits_dialog_title">Android 10 Permissions &amp; Limits</string>
    <string name="limits_dialog_body">Overlay permission (SYSTEM_ALERT_WINDOW) is required to place touch-consuming rectangles above other apps.\n\nAccessibility Service is optional and does NOT replace overlay permission or bypass system security.\n\nWhat Android 10 does NOT allow:\n• Blocking touches on the lock screen, status bar, or notification shade.\n• Staying interactive over permission prompts or APK installers (tapjacking protection blocks taps when overlays are drawn).\n• Guaranteeing mm accuracy if a device reports incorrect xdpi/ydpi hardware metadata.\n• Preventing aggressive OEM battery killers from stopping background services unless excluded.</string>
</resources>
`,
    },
    {
      path: 'README.md',
      category: 'Docs',
      language: 'markdown',
      summary: 'Setup guide, local APK build commands, and honest Android 10 capability summary.',
      content: `# Edge Touch Guard (Android 10 / Java)

Complete Android Studio Java project compatible with Android 10 (\`compileSdkVersion 29\`, \`targetSdkVersion 29\`, \`minSdkVersion 23\`).

## Included Features
- Multiple independent rectangular touch-blocking overlays (\`TYPE_APPLICATION_OVERLAY\`).
- Adjustable X, Y, width, and height in **millimeters (mm)** or **pixels (px)** using safe \`DisplayMetrics\` conversion.
- Fullscreen drag-and-resize region picker (\`RegionPickerActivity\` + \`RegionEditorView\`).
- Global ON/OFF toggle plus a persistent foreground notification with **Turn On / Turn Off / Stop** actions.
- Automatic persistence via \`SharedPreferences\` (\`GuardSettings.java\`).
- Optional companion \`TouchGuardAccessibilityService\` that keeps overlays aligned on orientation change without reading screen content.

## How to Build the APK
### Option 1: Android Studio
1. Extract this ZIP archive.
2. Open the \`EdgeTouchGuard\` folder in Android Studio.
3. Let Gradle sync finish (uses JDK 11 and Android SDK Platform 29).
4. Select **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
5. Your debug APK is written to \`app/build/outputs/apk/debug/app-debug.apk\`.

### Option 2: Command Line
\`\`\`bash
gradle assembleDebug
\`\`\`

### Option 3: GitHub Actions (No Local Android Studio Required)
Push this folder to a GitHub repository. The included \`.github/workflows/build-apk.yml\` compiles \`app-debug.apk\` automatically and uploads it as a downloadable workflow artifact.

## Honest Android 10 Limitations
- Cannot block touches on the lock screen / keyguard, status bar, or notification shade.
- Android tapjacking protection blocks taps on runtime permission dialogs and APK installers while overlays are visible; pause using the persistent notification toggle.
- Edge-to-edge gesture navigation swipes may still trigger at the screen bezel depending on OEM firmware.
- Physical \`mm\` conversion relies on manufacturer-reported \`xdpi\` / \`ydpi\` values.
`,
    },
  ];

  return files;
}
