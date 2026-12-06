-- Local development only. Opens the Lounge for 30 days so the phase 0 room
-- can be exercised. Production windows are staffed shifts, inserted by an operator.
-- Ages 15–17 stay closed until app_flags.y15_17_rooms_open is set true after counsel review.

insert into public.room_windows (room_id, starts_at, ends_at)
select id, now() - interval '1 hour', now() + interval '30 days'
from public.rooms
where slug = 'lounge';
