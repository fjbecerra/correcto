package com.pakius.correcto

import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.graphics.PixelFormat
import android.os.Build
import android.content.Context
import android.content.Intent
import android.provider.Settings
import android.view.Gravity
import android.view.WindowManager
import android.widget.TextView
import android.widget.Toast
import android.graphics.Color
import android.graphics.drawable.GradientDrawable
import android.util.Log

class CorrectoGuardService : AccessibilityService() {
    

    private var windowManager: WindowManager? = null
    private var bubble: TextView? = null
    private var lastText = ""
    private var lastWarningTime = 0L

    companion object {
    private const val TAG = "CorrectoGuard"
}

    override fun onServiceConnected() {
        Log.d(TAG, "Accessibility service CONNECTED")
        super.onServiceConnected()


        windowManager = getSystemService(WINDOW_SERVICE) as WindowManager

        // We only listen for text changes.
        serviceInfo.eventTypes =
            AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED or
            AccessibilityEvent.TYPE_VIEW_FOCUSED

        serviceInfo.feedbackType =
            android.accessibilityservice.AccessibilityServiceInfo.FEEDBACK_GENERIC

        serviceInfo.flags =
            android.accessibilityservice.AccessibilityServiceInfo.FLAG_REPORT_VIEW_IDS or
            android.accessibilityservice.AccessibilityServiceInfo.FLAG_RETRIEVE_INTERACTIVE_WINDOWS

        serviceInfo.notificationTimeout = 300
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
    if (event == null) return

    val packageName = event.packageName?.toString() ?: return

    Log.d(
        TAG,
        "Event received: package=$packageName type=${event.eventType}"
    )

    // Never inspect Correcto itself or the keyboard.
    if (packageName == applicationContext.packageName) return
    if (packageName.contains("inputmethod")) return

    if (event.eventType != AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED) {
        return
    }

    val text = event.text
        ?.joinToString(" ")
        ?.trim()
        .orEmpty()

    Log.d(TAG, "Text change received: length=${text.length}")

    if (text.isBlank() || text == lastText) return

    lastText = text

    Log.d(TAG, "New text detected from $packageName")

    getSharedPreferences("correcto_guard", Context.MODE_PRIVATE)
        .edit()
        .putString("pending_text", text)
        .putString("source_package", packageName)
        .apply()

    showBubble()

    if (containsSensitivePattern(text)) {
        Log.d(TAG, "Sensitive pattern detected")
        showWarning()
    }
}

    private fun containsSensitivePattern(text: String): Boolean {
        val patterns = listOf(
            Regex("""\b[A-Z]{2}\d{6}[A-Z]?\b""", RegexOption.IGNORE_CASE),
            Regex("""\b[A-Z]{2}\d{2}(?:\s?\d{4}){3,7}\b""", RegexOption.IGNORE_CASE),
            Regex("""\b(?:password|passwd|api[_ -]?key|access[_ -]?token)\s*[:=]\s*\S+""", RegexOption.IGNORE_CASE),
            Regex("""\bAKIA[0-9A-Z]{16}\b"""),
            Regex("""\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b""", RegexOption.IGNORE_CASE)
        )

        return patterns.any { it.containsMatchIn(text) }
    }

    private fun showWarning() {
        val now = System.currentTimeMillis()

        if (now - lastWarningTime < 3000) return
        lastWarningTime = now

        android.os.Handler(mainLooper).post {
            Toast.makeText(
                this,
                "Correcto: possible sensitive information detected",
                Toast.LENGTH_LONG
            ).show()
        }
    }

    private fun showBubble() {
        if (bubble != null) return

        android.os.Handler(mainLooper).post {
            if (bubble != null) return@post

            val view = TextView(this).apply {
                text = "C"
                textSize = 20f
                setTextColor(Color.WHITE)
                gravity = Gravity.CENTER

                background = GradientDrawable().apply {
                    shape = GradientDrawable.OVAL
                    setColor(Color.rgb(35, 95, 220))
                }

                setOnClickListener {
                    openCorrecto()
                }
            }

            val params = WindowManager.LayoutParams(
                56,
                56,
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
                    WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                else
                    WindowManager.LayoutParams.TYPE_PHONE,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                    WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.END or Gravity.CENTER_VERTICAL
                x = 16
            }

            try {
                windowManager?.addView(view, params)
                bubble = view
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    private fun openCorrecto() {
        val intent = packageManager.getLaunchIntentForPackage(packageName)
            ?: return

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        startActivity(intent)
    }

    override fun onInterrupt() {}

    override fun onDestroy() {
        super.onDestroy()

        try {
            bubble?.let { windowManager?.removeView(it) }
        } catch (_: Exception) {}

        bubble = null
    }

    fun openAccessibilitySettings() {
    val intent = Intent(
        android.provider.Settings.ACTION_ACCESSIBILITY_SETTINGS
    )
    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    startActivity(intent)
}
}