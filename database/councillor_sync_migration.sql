-- ==============================================================================
-- CIVICCONNECT 2.0 - CROSS-DEVICE COUNCILLOR & REALTIME SYNCHRONIZATION MIGRATION
-- Safe & Idempotent: Preserves all existing records and keeps RLS strictly ON.
-- Run this in Supabase Dashboard -> SQL Editor if your database was created earlier.
-- ==============================================================================

-- 1. Allow 'councillor' and 'representative' roles on public.profiles
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check CHECK (
    role IN ('citizen', 'councillor', 'representative', 'admin')
);

-- 2. Add missing ward & evidence columns on public.complaints
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS ward_number INTEGER;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS ward_name TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS councillor_name TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS citizen_name TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS citizen_mobile TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS completion_evidence TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS location_accuracy DOUBLE PRECISION;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS gps_captured_at TIMESTAMPTZ;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS image_source TEXT DEFAULT 'upload';
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS ai_classification_status TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS is_category_corrected BOOLEAN DEFAULT FALSE;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS image_authenticity_status TEXT;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS image_authenticity_score DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS idx_complaints_ward ON public.complaints(ward_number);

-- 3. Role & Ward Jurisdiction RLS Helper Functions
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_councillor()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid() AND role IN ('councillor', 'representative')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.extract_ward_number(val TEXT)
RETURNS INTEGER AS $$
DECLARE
    m TEXT[];
BEGIN
    IF val IS NULL OR BTRIM(val) = '' THEN
        RETURN NULL;
    END IF;
    m := regexp_match(val, '(\d+)');
    IF m IS NOT NULL THEN
        RETURN m[1]::INTEGER;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

CREATE OR REPLACE FUNCTION public.is_councillor_for_complaint(
    comp_ward INTEGER,
    comp_location TEXT,
    comp_ward_name TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    c_ward_text TEXT;
    c_ward_num INTEGER;
BEGIN
    SELECT ward_number INTO c_ward_text
    FROM public.profiles
    WHERE id = auth.uid() AND role IN ('councillor', 'representative')
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    c_ward_num := public.extract_ward_number(c_ward_text);
    -- If councillor profile has no specific ward restriction assigned, allow all municipal wards
    IF c_ward_num IS NULL THEN
        RETURN TRUE;
    END IF;

    RETURN (
        comp_ward = c_ward_num
        OR public.extract_ward_number(comp_ward_name) = c_ward_num
        OR COALESCE(comp_location, '') ~* ('ward\s*' || c_ward_num::TEXT || '(\D|$)')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Updated RLS Policies (RLS stays strictly ENABLED)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT
    USING (auth.uid() = id OR public.is_admin() OR public.is_councillor());

DROP POLICY IF EXISTS "Complaints view policy" ON public.complaints;
CREATE POLICY "Complaints view policy" ON public.complaints FOR SELECT
    USING (
        auth.uid() = citizen_id
        OR public.is_admin()
        OR (public.is_councillor() AND public.is_councillor_for_complaint(ward_number, location_name, ward_name))
    );

DROP POLICY IF EXISTS "Only admins can update complaints" ON public.complaints;
DROP POLICY IF EXISTS "Admins and ward councillors can update complaints" ON public.complaints;
CREATE POLICY "Admins and ward councillors can update complaints" ON public.complaints FOR UPDATE
    USING (
        public.is_admin()
        OR (public.is_councillor() AND public.is_councillor_for_complaint(ward_number, location_name, ward_name))
    )
    WITH CHECK (
        public.is_admin()
        OR (public.is_councillor() AND public.is_councillor_for_complaint(ward_number, location_name, ward_name))
    );

DROP POLICY IF EXISTS "Authorized users can view complaint status history" ON public.complaint_status_history;
CREATE POLICY "Authorized users can view complaint status history" ON public.complaint_status_history FOR SELECT
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.complaints c
            WHERE c.id = complaint_id
              AND (
                  c.citizen_id = auth.uid()
                  OR (public.is_councillor() AND public.is_councillor_for_complaint(c.ward_number, c.location_name, c.ward_name))
              )
        )
    );

DO $$
BEGIN
    IF to_regclass('public.notification_history') IS NOT NULL THEN
        DROP POLICY IF EXISTS "Users can view notifications directed to them" ON public.notification_history;
        CREATE POLICY "Users can view notifications directed to them"
        ON public.notification_history FOR SELECT
        USING (
            auth.uid() = receiver_user_id
            OR public.is_admin()
            OR (
                public.is_councillor()
                AND receiver_role = 'councillor'
                AND public.is_councillor_for_complaint(target_ward, NULL, NULL)
            )
            OR (auth.jwt()->>'role' IN ('service_role', 'admin'))
        );
    END IF;
END $$;

-- 5. Enable Supabase Realtime for automatic cross-device updates
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'complaints'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.complaints;
        END IF;
        IF NOT EXISTS (
            SELECT 1 FROM pg_publication_tables
            WHERE pubname = 'supabase_realtime'
              AND schemaname = 'public'
              AND tablename = 'notification_history'
        ) THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.notification_history;
        END IF;
    END IF;
END $$;
