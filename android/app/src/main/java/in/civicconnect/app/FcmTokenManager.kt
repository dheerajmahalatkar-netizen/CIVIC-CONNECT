package in.civicconnect.app

import android.content.Context
import android.util.Log
import com.google.firebase.messaging.FirebaseMessaging
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

object FcmTokenManager {
    private const val TAG = "FcmTokenManager"
    private const val PREFS_NAME = "civicconnect_prefs"
    private const val KEY_FCM_TOKEN = "fcm_token"
    private const val KEY_USER_ID = "user_id"
    private const val KEY_USER_ROLE = "user_role"
    private const val KEY_WARD_NUMBER = "ward_number"
    private const val KEY_DEPT_CODE = "department_code"

    // Set your production Supabase URL or Vercel API endpoint
    var backendApiUrl = "https://civicconnect.vercel.app/api/send-push"
    var supabaseUrl = "https://your-project.supabase.co"
    var supabaseAnonKey = "your-supabase-anon-key"

    fun saveLocalToken(context: Context, token: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_FCM_TOKEN, token).apply()
    }

    fun getLocalToken(context: Context): String? {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_FCM_TOKEN, null)
    }

    /**
     * Associates the FCM token with an authenticated user profile.
     * Call this upon successful login or role switch.
     */
    fun setUserContext(
        context: Context,
        userId: String,
        userRole: String, // "councillor", "admin", "citizen"
        wardNumber: Int? = null,
        departmentCode: String? = null
    ) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit()
            .putString(KEY_USER_ID, userId)
            .putString(KEY_USER_ROLE, userRole)
            .putInt(KEY_WARD_NUMBER, wardNumber ?: 12)
            .putString(KEY_DEPT_CODE, departmentCode ?: "PWD")
            .apply()

        // Fetch current token and sync with backend
        FirebaseMessaging.getInstance().token.addOnSuccessListener { token ->
            saveLocalToken(context, token)
            syncTokenWithBackend(context, token)
        }
    }

    /**
     * Synchronizes the Android device token to Supabase `device_tokens` table.
     */
    fun syncTokenWithBackend(context: Context, token: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val userId = prefs.getString(KEY_USER_ID, "demo-android-user") ?: "demo-android-user"
        val userRole = prefs.getString(KEY_USER_ROLE, "councillor") ?: "councillor"
        val wardNumber = prefs.getInt(KEY_WARD_NUMBER, 12)
        val deptCode = prefs.getString(KEY_DEPT_CODE, "PWD")

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val client = OkHttpClient()
                val payload = JSONObject().apply {
                    put("fcm_token", token)
                    put("user_id", userId)
                    put("user_role", userRole)
                    put("device_type", "android")
                    put("token_status", "active")
                    if (userRole == "councillor") put("ward_number", wardNumber)
                    if (userRole == "admin") put("department_code", deptCode)
                }

                val mediaType = "application/json; charset=utf-8".toMediaType()
                val body = payload.toString().toRequestBody(mediaType)

                // Upsert into Supabase device_tokens REST endpoint
                val request = Request.Builder()
                    .url("$supabaseUrl/rest/v1/device_tokens")
                    .addHeader("apikey", supabaseAnonKey)
                    .addHeader("Authorization", "Bearer $supabaseAnonKey")
                    .addHeader("Prefer", "resolution=merge-duplicates")
                    .post(body)
                    .build()

                val response = client.newCall(request).execute()
                Log.d(TAG, "Sync device_token to Supabase result code: ${response.code}")
            } catch (e: Exception) {
                Log.w(TAG, "Offline/Local mode: token saved locally, sync pending connectivity: ${e.message}")
            }
        }
    }

    /**
     * Deactivates the token when user logs out.
     */
    fun unregisterDevice(context: Context) {
        val token = getLocalToken(context) ?: return
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().clear().apply()

        CoroutineScope(Dispatchers.IO).launch {
            try {
                val client = OkHttpClient()
                val payload = JSONObject().apply {
                    put("token_status", "revoked")
                }
                val body = payload.toString().toRequestBody("application/json".toMediaType())

                val request = Request.Builder()
                    .url("$supabaseUrl/rest/v1/device_tokens?fcm_token=eq.$token")
                    .addHeader("apikey", supabaseAnonKey)
                    .addHeader("Authorization", "Bearer $supabaseAnonKey")
                    .patch(body)
                    .build()

                client.newCall(request).execute()
                Log.d(TAG, "Deactivated FCM device token on logout.")
            } catch (e: Exception) {
                Log.w(TAG, "Token deactivation exception: ${e.message}")
            }
        }
    }
}
