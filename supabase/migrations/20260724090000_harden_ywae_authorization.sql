-- Restrict place management to administrators. Previously every authenticated
-- account could insert, update, and delete every place.
DROP POLICY IF EXISTS "Authenticated can read places" ON public.places;
DROP POLICY IF EXISTS "Authenticated can insert places" ON public.places;
DROP POLICY IF EXISTS "Authenticated can update places" ON public.places;
DROP POLICY IF EXISTS "Authenticated can delete places" ON public.places;

CREATE POLICY "Authenticated can read places"
ON public.places
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins can insert places"
ON public.places
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_admin = true
  )
);

CREATE POLICY "Admins can update places"
ON public.places
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_admin = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_admin = true
  )
);

CREATE POLICY "Admins can delete places"
ON public.places
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = (SELECT auth.uid())
      AND is_admin = true
  )
);

-- A user may edit presentation fields on their own profile, but cannot grant
-- themselves admin status or points through the Data API.
DROP POLICY IF EXISTS "Users can read all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Users can read own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = id);

CREATE POLICY "Users can update own profile"
ON public.profiles
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = id)
WITH CHECK ((SELECT auth.uid()) = id);

REVOKE UPDATE ON TABLE public.profiles FROM authenticated;
GRANT UPDATE (display_name, avatar_url)
ON TABLE public.profiles
TO authenticated;

-- Pin function resolution and remove direct Data API execution from internal
-- trigger/event-trigger functions.
ALTER FUNCTION public.haversine(
  double precision,
  double precision,
  double precision,
  double precision
) SET search_path = public, pg_temp;

ALTER FUNCTION public.nearby_places_all(
  double precision,
  double precision,
  double precision,
  text[]
) SET search_path = public, pg_temp;

ALTER FUNCTION public.handle_new_user()
SET search_path = public, pg_temp;

REVOKE EXECUTE ON FUNCTION public.handle_new_user()
FROM PUBLIC, anon, authenticated;

REVOKE EXECUTE ON FUNCTION public.rls_auto_enable()
FROM PUBLIC, anon, authenticated;
