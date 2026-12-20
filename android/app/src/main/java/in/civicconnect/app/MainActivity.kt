package in.civicconnect.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.firebase.messaging.FirebaseMessaging

class MainActivity : AppCompatActivity() {

    companion object {
        private const val TAG = "MainActivity"
        // Replace with your Vercel deployment URL or local IP address for physical Android testing
        const val BASE_URL = "https://civicconnect.vercel.app"
    }

    private lateinit var webView: WebView

    // Android 13+ (API 33) Runtime Notification Permission Launcher
    private val requestPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { isGranted: Boolean ->
        if (isGranted) {
            Log.d(TAG, "POST_NOTIFICATIONS permission granted by user.")
            fetchAndRegisterFcmToken()
        } else {
            Log.w(TAG, "POST_NOTIFICATIONS permission denied by user.")
            Toast.makeText(this, "Enable notifications in settings to receive ward alerts", Toast.LENGTH_LONG).show()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Initialize WebView layout
        webView = WebView(this).apply {
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                cacheMode = WebSettings.LOAD_DEFAULT
                useWideViewPort = true
                loadWithOverviewMode = true
            }
            webViewClient = WebViewClient()
        }
        setContentView(webView)

        // 1. Request Android 13+ Notification Permission
        checkNotificationPermission()

        // 2. Fetch and register FCM token
        fetchAndRegisterFcmToken()

        // 3. Handle Notification Click Navigation / Deep Links
        handleIncomingIntent(intent)
    }

    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntent(intent)
    }

    private fun checkNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                requestPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }

    private fun fetchAndRegisterFcmToken() {
        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
            if (!task.isSuccessful) {
                Log.w(TAG, "Fetching FCM registration token failed", task.exception)
                return@addOnCompleteListener
            }

            val token = task.result
            Log.d(TAG, "Active FCM Device Token: $token")
            FcmTokenManager.saveLocalToken(this, token)
            FcmTokenManager.syncTokenWithBackend(this, token)
        }
    }

    private fun handleIncomingIntent(intent: Intent?) {
        if (intent == null) {
            webView.loadUrl(BASE_URL)
            return
        }

        val complaintId = intent.getStringExtra("complaint_id")
        val routeUrl = intent.getStringExtra("route_url") ?: "/councillor"

        Log.d(TAG, "Notification clicked! Route: $routeUrl, Complaint: $complaintId")

        val targetUrl = if (routeUrl.startsWith("http")) {
            routeUrl
        } else {
            "$BASE_URL$routeUrl"
        }

        webView.loadUrl(targetUrl)
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }
}
