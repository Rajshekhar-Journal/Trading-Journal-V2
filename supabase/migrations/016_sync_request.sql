-- 016_sync_request.sql — "Sync with broker now" from the journal.
-- The journal cannot reach the Order Gateway (it runs on the home machine, loopback only, address not kept here).
-- So the journal stamps a request on its own exec_state row; the gateway checks every few seconds and syncs.
ALTER TABLE exec_state ADD COLUMN IF NOT EXISTS sync_requested_at TIMESTAMPTZ;
-- Check:  SELECT sync_requested_at, last_sync_at FROM exec_state;
