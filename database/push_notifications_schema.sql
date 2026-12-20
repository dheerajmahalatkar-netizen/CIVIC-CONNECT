-- ==============================================================================
-- CIVICCONNECT 2.0 - REAL-TIME MOBILE & WEB PUSH NOTIFICATIONS SCHEMA
-- Supports: Firebase Cloud Messaging (FCM), Android Devices, Web Push,
--           Targeted Councillor & CDO Routing, Delivery Audit, and RLS
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. DEVICE TOKENS TABLE
-- Stores FCM registration tokens for Android and Web browser clients.
-- Supports multi-device logins per user, automatic deactivation on logout.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.device_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    user_role TEXT NOT NULL CHECK (user_role IN ('citizen', 'councillor', 'admin', 'department')),
    fcm_token TEXT UNIQUE NOT NULL,
    device_type TEXT NOT NULL CHECK (device_type IN ('android', 'web', 'ios')),
    token_status TEXT NOT NULL DEFAULT 'active' CHECK (token_status IN ('active', 'revoked', 'expired')),
    ward_number INTEGER, -- Set for councillors (e.g. 12) to enable immediate ward targeting
    department_code TEXT, -- Set for CDOs (e.g. 'PWD', 'SWM', 'MESCOM', 'KUWSDB')
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    last_updated TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_device_tokens_user ON public.device_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_device_tokens_role ON public.device_tokens(user_role);
CREATE INDEX IF NOT EXISTS idx_device_tokens_ward ON public.device_tokens(ward_number) WHERE user_role = 'councillor';
CREATE INDEX IF NOT EXISTS idx_device_tokens_dept ON public.device_tokens(department_code) WHERE user_role IN ('admin', 'department');
CREATE INDEX IF NOT EXISTS idx_device_tokens_active ON public.device_tokens(token_status) WHERE token_status = 'active';

-- ------------------------------------------------------------------------------
-- 2. NOTIFICATION HISTORY TABLE
-- Complete audit trail of all dispatched push notifications with delivery status.
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    complaint_id UUID REFERENCES public.complaints(id) ON DELETE CASCADE,
    complaint_number TEXT NOT NULL,
    sender_role TEXT NOT NULL CHECK (sender_role IN ('system', 'citizen', 'councillor', 'admin')),
    receiver_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    receiver_role TEXT NOT NULL CHECK (receiver_role IN ('councillor', 'admin', 'department', 'citizen')),
    target_ward INTEGER,
    target_department TEXT,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    route_url TEXT, -- Client route (e.g. '/councillor?ref=CC-SHIV-2026-1001' or '/admin?ref=CC-SHIV-2026-1001')
    delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'delivered', 'failed', 'offline_queued')),
    fcm_message_id TEXT,
    error_details TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notif_complaint ON public.notification_history(complaint_id);
CREATE INDEX IF NOT EXISTS idx_notif_receiver ON public.notification_history(receiver_user_id);
CREATE INDEX IF NOT EXISTS idx_notif_role_ward ON public.notification_history(receiver_role, target_ward);
CREATE INDEX IF NOT EXISTS idx_notif_created ON public.notification_history(created_at DESC);

-- ------------------------------------------------------------------------------
-- 3. ROW LEVEL SECURITY (RLS) POLICIES
-- ------------------------------------------------------------------------------
ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_history ENABLE ROW LEVEL SECURITY;

-- Device Tokens Policies:
-- Users can insert and manage their own device tokens
CREATE POLICY "Users can insert their own device tokens"
ON public.device_tokens FOR INSERT
WITH CHECK (auth.uid() = user_id OR auth.uid() IS NULL); -- allows anonymous/pre-auth token sync

CREATE POLICY "Users can view their own device tokens"
ON public.device_tokens FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own device tokens"
ON public.device_tokens FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own device tokens"
ON public.device_tokens FOR DELETE
USING (auth.uid() = user_id);

-- Service role has full access to query tokens for sending FCM multicasts
CREATE POLICY "Service role full access on device_tokens"
ON public.device_tokens FOR ALL
USING (auth.jwt()->>'role' = 'service_role');

-- Notification History Policies:
CREATE POLICY "Users can view notifications directed to them"
ON public.notification_history FOR SELECT
USING (
    auth.uid() = receiver_user_id
    OR (auth.jwt()->>'role' IN ('service_role', 'admin'))
);

CREATE POLICY "Service role full access on notification_history"
ON public.notification_history FOR ALL
USING (auth.jwt()->>'role' = 'service_role');

-- ------------------------------------------------------------------------------
-- 4. HELPER FUNCTION: REGISTER OR REFRESH DEVICE TOKEN
-- Called by Android app or Web service worker to upsert FCM token safely.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_device_token(
    p_user_id UUID,
    p_user_role TEXT,
    p_fcm_token TEXT,
    p_device_type TEXT,
    p_ward_number INTEGER DEFAULT NULL,
    p_department_code TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
    v_token_id UUID;
BEGIN
    INSERT INTO public.device_tokens (
        user_id,
        user_role,
        fcm_token,
        device_type,
        token_status,
        ward_number,
        department_code,
        last_updated
    )
    VALUES (
        p_user_id,
        p_user_role,
        p_fcm_token,
        p_device_type,
        'active',
        p_ward_number,
        p_department_code,
        NOW()
    )
    ON CONFLICT (fcm_token) DO UPDATE
    SET user_id = EXCLUDED.user_id,
        user_role = EXCLUDED.user_role,
        device_type = EXCLUDED.device_type,
        token_status = 'active',
        ward_number = COALESCE(EXCLUDED.ward_number, public.device_tokens.ward_number),
        department_code = COALESCE(EXCLUDED.department_code, public.device_tokens.department_code),
        last_updated = NOW()
    RETURNING id INTO v_token_id;

    RETURN v_token_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
