package in.civicconnect.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.media.RingtoneManager
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

class MyFirebaseMessagingService : FirebaseMessagingService() {

    companion object {
        private const val TAG = "CivicFCM"
        const val CHANNEL_ID = "civicconnect_complaints_channel"
        const val CHANNEL_NAME = "Civic Grievance Alerts"
    }

    /**
     * Called when a new FCM token is generated or refreshed.
     * Automatically syncs the updated token to the Supabase backend.
     */
    override fun onNewToken(token: String) {
        super.onNewToken(token)
        Log.d(TAG, "New FCM Registration Token generated: $token")
        FcmTokenManager.saveLocalToken(this, token)
        FcmTokenManager.syncTokenWithBackend(this, token)
    }

    /**
     * Called when a push message is received.
     * Works when the app is in the Foreground, Background, or Closed.
     */
    override fun onMessageReceived(remoteMessage: RemoteMessage) {
        super.onMessageReceived(remoteMessage)
        Log.d(TAG, "From: ${remoteMessage.from}")

        // 1. Extract payload title & body
        val title = remoteMessage.notification?.title
            ?: remoteMessage.data["title"]
            ?: "CivicConnect Notification"

        val message = remoteMessage.notification?.body
            ?: remoteMessage.data["message"]
            ?: "New civic grievance update received."

        // 2. Extract structured routing data
        val complaintId = remoteMessage.data["complaint_id"] ?: ""
        val complaintNumber = remoteMessage.data["complaint_number"] ?: ""
        val wardNumber = remoteMessage.data["ward_number"] ?: ""
        val category = remoteMessage.data["category"] ?: ""
        val routeUrl = remoteMessage.data["route_url"] ?: "/councillor"

        Log.d(TAG, "Payload Data -> ID: $complaintId, Ref: $complaintNumber, Ward: $wardNumber, Route: $routeUrl")

        // 3. Display Android System Notification in Notification Bar
        sendNotification(
            title = title,
            messageBody = message,
            complaintId = complaintId,
            complaintNumber = complaintNumber,
            routeUrl = routeUrl
        )
    }

    /**
     * Builds and displays the Android status bar notification.
     * Tapping navigates directly to the relevant complaint in Councillor or CDO dashboard.
     */
    private fun sendNotification(
        title: String,
        messageBody: String,
        complaintId: String,
        complaintNumber: String,
        routeUrl: String
    ) {
        createNotificationChannel()

        // Explicit Intent to MainActivity carrying routing extras
        val intent = Intent(this, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("complaint_id", complaintId)
            putExtra("complaint_number", complaintNumber)
            putExtra("route_url", routeUrl)
            action = "OPEN_COMPLAINT_ACTION"
        }

        val pendingIntentFlags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        val pendingIntent = PendingIntent.getActivity(
            this,
            System.currentTimeMillis().toInt(),
            intent,
            pendingIntentFlags
        )

        val defaultSoundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)

        val notificationBuilder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setContentTitle(title)
            .setContentText(messageBody)
            .setStyle(NotificationCompat.BigTextStyle().bigText(messageBody))
            .setAutoCancel(true)
            .setSound(defaultSoundUri)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pendingIntent)
            .setVibrate(longArrayOf(0, 250, 150, 250))

        val notificationId = if (complaintNumber.isNotEmpty()) {
            complaintNumber.hashCode()
        } else {
            System.currentTimeMillis().toInt()
        }

        try {
            NotificationManagerCompat.from(this).notify(notificationId, notificationBuilder.build())
        } catch (e: SecurityException) {
            Log.e(TAG, "Notification permission missing on Android 13+: ${e.message}")
        }
    }

    /**
     * Creates high-priority notification channel for Android 8.0+ (Oreo).
     */
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                description = "Real-time civic alerts for Ward Councillors and CDO Officers"
                enableLights(true)
                enableVibration(true)
                setShowBadge(true)
                lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
            }

            val notificationManager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }
}
