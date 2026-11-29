ALTER TABLE public.tournaments
ADD COLUMN IF NOT EXISTS deleted boolean NOT NULL DEFAULT false;
