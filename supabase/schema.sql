-- ============================================================================
-- LIAO v2 — Supabase Schema, RLS, RPCs, Realtime & Storage Setup
-- 在 Supabase Dashboard -> SQL Editor 中一次性执行即可完成全部后端初始化。
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Tables
-- ----------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique
    constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null
    constraint profiles_display_name_len check (char_length(display_name) between 1 and 40),
  avatar_url text,
  bio text not null default ''
    constraint profiles_bio_len check (char_length(bio) <= 160),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending'
    constraint friend_requests_status_check check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friend_requests_not_self check (sender_id <> receiver_id),
  constraint friend_requests_pair_unique unique (sender_id, receiver_id)
);

create table if not exists public.friendships (
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  constraint friendships_not_self check (user_id <> friend_id)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null constraint conversations_type_check check (type in ('direct', 'group')),
  name text constraint conversations_name_len check (name is null or char_length(name) between 1 and 60),
  avatar_url text,
  created_by uuid references public.profiles(id) on delete set null,
  direct_key text unique,
  last_message_text text,
  last_message_type text,
  last_message_at timestamptz,
  last_message_sender_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member'
    constraint conversation_members_role_check check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  type text not null default 'text'
    constraint messages_type_check check (type in ('text', 'image', 'file', 'system')),
  content text not null default ''
    constraint messages_content_len check (char_length(content) <= 5000),
  file_path text,
  file_name text,
  file_size bigint,
  file_mime text,
  created_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_profiles_username on public.profiles (username);
create index if not exists idx_friend_requests_receiver on public.friend_requests (receiver_id, status);
create index if not exists idx_friend_requests_sender on public.friend_requests (sender_id, status);
create index if not exists idx_friendships_user on public.friendships (user_id);
create index if not exists idx_conv_members_user on public.conversation_members (user_id);
create index if not exists idx_messages_conv_created on public.messages (conversation_id, created_at desc);
create index if not exists idx_conversations_updated on public.conversations (updated_at desc);

-- ----------------------------------------------------------------------------
-- 2. Helper Functions (SECURITY DEFINER to avoid RLS recursion)
-- ----------------------------------------------------------------------------

create or replace function public.is_conversation_member(p_conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = p_conv_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_conversation_owner(p_conv_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.conversation_members
    where conversation_id = p_conv_id
      and user_id = auth.uid()
      and role = 'owner'
  );
$$;

create or replace function public.are_friends(p_u1 uuid, p_u2 uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.friendships
    where user_id = p_u1 and friend_id = p_u2
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. Triggers
-- ----------------------------------------------------------------------------

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_raw_username text;
  v_username text;
  v_display_name text;
begin
  v_raw_username := lower(coalesce(new.raw_user_meta_data->>'username', ''));
  v_raw_username := regexp_replace(v_raw_username, '[^a-z0-9_]', '', 'g');

  if char_length(v_raw_username) < 3 then
    v_username := 'u_' || left(replace(new.id::text, '-', ''), 10);
  else
    v_username := left(v_raw_username, 20);
  end if;

  v_display_name := nullif(trim(coalesce(new.raw_user_meta_data->>'display_name', '')), '');
  if v_display_name is null then
    v_display_name := v_username;
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, v_username, left(v_display_name, 40))
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Auto-update conversation summary & sender read cursor on new message
create or replace function public.handle_new_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_preview text;
begin
  if new.type = 'image' then
    v_preview := '[图片]';
  elsif new.type = 'file' then
    v_preview := '[文件] ' || coalesce(new.file_name, '');
  else
    v_preview := left(new.content, 120);
  end if;

  update public.conversations
  set
    last_message_text = v_preview,
    last_message_type = new.type,
    last_message_at = new.created_at,
    last_message_sender_id = new.sender_id,
    updated_at = new.created_at
  where id = new.conversation_id;

  if new.sender_id is not null then
    update public.conversation_members
    set last_read_at = greatest(last_read_at, new.created_at)
    where conversation_id = new.conversation_id
      and user_id = new.sender_id;
  end if;

  return new;
end;
$$;

drop trigger if exists on_message_inserted on public.messages;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute function public.handle_new_message();

-- ----------------------------------------------------------------------------
-- 4. Atomic Business RPCs
-- ----------------------------------------------------------------------------

-- Accept a pending friend request atomically
create or replace function public.accept_friend_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req public.friend_requests;
begin
  select * into v_req
  from public.friend_requests
  where id = p_request_id
    and receiver_id = auth.uid()
    and status = 'pending';

  if not found then
    raise exception 'Friend request not found or already handled';
  end if;

  update public.friend_requests
  set status = 'accepted', updated_at = now()
  where id = p_request_id;

  insert into public.friendships (user_id, friend_id)
  values
    (v_req.sender_id, v_req.receiver_id),
    (v_req.receiver_id, v_req.sender_id)
  on conflict do nothing;
end;
$$;

-- Remove a friend symmetrically
create or replace function public.remove_friend(p_friend_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.friendships
  where (user_id = auth.uid() and friend_id = p_friend_id)
     or (user_id = p_friend_id and friend_id = auth.uid());

  delete from public.friend_requests
  where (sender_id = auth.uid() and receiver_id = p_friend_id)
     or (sender_id = p_friend_id and receiver_id = auth.uid());
end;
$$;

-- Get or create a 1-on-1 conversation (friends only)
create or replace function public.get_or_create_direct_conversation(p_target_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_key text;
  v_conv_id uuid;
begin
  if v_me is null then
    raise exception 'Not authenticated';
  end if;
  if v_me = p_target_user_id then
    raise exception 'Cannot chat with yourself';
  end if;
  if not public.are_friends(v_me, p_target_user_id) then
    raise exception 'You must be friends to start a direct chat';
  end if;

  v_key := least(v_me::text, p_target_user_id::text) || ':' || greatest(v_me::text, p_target_user_id::text);

  select id into v_conv_id
  from public.conversations
  where direct_key = v_key;

  if v_conv_id is not null then
    return v_conv_id;
  end if;

  insert into public.conversations (type, created_by, direct_key)
  values ('direct', v_me, v_key)
  on conflict (direct_key) do update set updated_at = conversations.updated_at
  returning id into v_conv_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values
    (v_conv_id, v_me, 'member'),
    (v_conv_id, p_target_user_id, 'member')
  on conflict do nothing;

  return v_conv_id;
end;
$$;

-- Create a group conversation with friends
create or replace function public.create_group_conversation(p_name text, p_member_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_clean_name text := trim(coalesce(p_name, ''));
  v_conv_id uuid;
  v_uid uuid;
  v_my_name text;
begin
  if v_me is null then
    raise exception 'Not authenticated';
  end if;
  if char_length(v_clean_name) < 1 or char_length(v_clean_name) > 60 then
    raise exception 'Group name must be 1-60 characters';
  end if;

  insert into public.conversations (type, name, created_by)
  values ('group', v_clean_name, v_me)
  returning id into v_conv_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  values (v_conv_id, v_me, 'owner');

  if p_member_ids is not null then
    foreach v_uid in array p_member_ids loop
      if v_uid <> v_me and public.are_friends(v_me, v_uid) then
        insert into public.conversation_members (conversation_id, user_id, role)
        values (v_conv_id, v_uid, 'member')
        on conflict do nothing;
      end if;
    end loop;
  end if;

  select display_name into v_my_name from public.profiles where id = v_me;

  insert into public.messages (conversation_id, sender_id, type, content)
  values (v_conv_id, v_me, 'system', coalesce(v_my_name, '群主') || ' 创建了群聊「' || v_clean_name || '」');

  return v_conv_id;
end;
$$;

-- Invite friends to an existing group
create or replace function public.invite_group_members(p_conv_id uuid, p_member_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_conv_type text;
  v_uid uuid;
  v_added_names text[] := '{}';
  v_name text;
  v_my_name text;
begin
  select type into v_conv_type from public.conversations where id = p_conv_id;
  if v_conv_type <> 'group' or not public.is_conversation_member(p_conv_id) then
    raise exception 'Not allowed to invite to this conversation';
  end if;

  foreach v_uid in array p_member_ids loop
    if v_uid <> v_me and public.are_friends(v_me, v_uid) then
      insert into public.conversation_members (conversation_id, user_id, role)
      values (p_conv_id, v_uid, 'member')
      on conflict do nothing;

      if found then
        select display_name into v_name from public.profiles where id = v_uid;
        if v_name is not null then
          v_added_names := array_append(v_added_names, v_name);
        end if;
      end if;
    end if;
  end loop;

  if array_length(v_added_names, 1) > 0 then
    select display_name into v_my_name from public.profiles where id = v_me;
    insert into public.messages (conversation_id, sender_id, type, content)
    values (p_conv_id, v_me, 'system', coalesce(v_my_name, '成员') || ' 邀请了 ' || array_to_string(v_added_names, '、') || ' 加入群聊');
  end if;
end;
$$;

-- Rename a group (any group member)
create or replace function public.rename_group(p_conv_id uuid, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_clean_name text := trim(coalesce(p_name, ''));
  v_conv_type text;
  v_my_name text;
begin
  select type into v_conv_type from public.conversations where id = p_conv_id;
  if v_conv_type <> 'group' or not public.is_conversation_member(p_conv_id) then
    raise exception 'Not allowed';
  end if;
  if char_length(v_clean_name) < 1 or char_length(v_clean_name) > 60 then
    raise exception 'Group name must be 1-60 characters';
  end if;

  update public.conversations
  set name = v_clean_name, updated_at = now()
  where id = p_conv_id;

  select display_name into v_my_name from public.profiles where id = v_me;
  insert into public.messages (conversation_id, sender_id, type, content)
  values (p_conv_id, v_me, 'system', coalesce(v_my_name, '成员') || ' 将群名称修改为「' || v_clean_name || '」');
end;
$$;

-- Kick a member (group owner only)
create or replace function public.kick_group_member(p_conv_id uuid, p_target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_target_name text;
begin
  if not public.is_conversation_owner(p_conv_id) then
    raise exception 'Only group owner can remove members';
  end if;
  if p_target_user_id = v_me then
    raise exception 'Owner cannot kick themselves';
  end if;

  select display_name into v_target_name from public.profiles where id = p_target_user_id;

  delete from public.conversation_members
  where conversation_id = p_conv_id and user_id = p_target_user_id;

  if found then
    insert into public.messages (conversation_id, sender_id, type, content)
    values (p_conv_id, v_me, 'system', coalesce(v_target_name, '成员') || ' 已被移出群聊');
  end if;
end;
$$;

-- Leave group (member) or dissolve group (owner)
create or replace function public.leave_or_dissolve_group(p_conv_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_conv_type text;
  v_my_name text;
begin
  select type into v_conv_type from public.conversations where id = p_conv_id;
  if v_conv_type <> 'group' or not public.is_conversation_member(p_conv_id) then
    raise exception 'Not allowed';
  end if;

  if public.is_conversation_owner(p_conv_id) then
    delete from public.conversations where id = p_conv_id;
  else
    select display_name into v_my_name from public.profiles where id = v_me;
    delete from public.conversation_members
    where conversation_id = p_conv_id and user_id = v_me;

    insert into public.messages (conversation_id, sender_id, type, content)
    values (p_conv_id, null, 'system', coalesce(v_my_name, '成员') || ' 退出了群聊');
  end if;
end;
$$;

-- Mark a conversation as read up to now()
create or replace function public.mark_conversation_read(p_conv_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversation_members
  set last_read_at = now()
  where conversation_id = p_conv_id
    and user_id = auth.uid();
end;
$$;

-- Fast batch unread count query for all of the current user's conversations
create or replace function public.get_unread_counts()
returns table (conversation_id uuid, unread_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select
    cm.conversation_id,
    count(m.id)::bigint as unread_count
  from public.conversation_members cm
  left join public.messages m
    on m.conversation_id = cm.conversation_id
   and m.created_at > cm.last_read_at
   and (m.sender_id is null or m.sender_id <> auth.uid())
   and m.type <> 'system'
  where cm.user_id = auth.uid()
  group by cm.conversation_id;
$$;

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ----------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.friend_requests enable row level security;
alter table public.friendships enable row level security;
alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;

-- profiles
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- friend_requests
drop policy if exists "friend_requests_select_involved" on public.friend_requests;
create policy "friend_requests_select_involved"
  on public.friend_requests for select
  to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

drop policy if exists "friend_requests_insert_sender" on public.friend_requests;
create policy "friend_requests_insert_sender"
  on public.friend_requests for insert
  to authenticated
  with check (sender_id = auth.uid() and receiver_id <> auth.uid() and status = 'pending');

drop policy if exists "friend_requests_update_receiver" on public.friend_requests;
create policy "friend_requests_update_receiver"
  on public.friend_requests for update
  to authenticated
  using (receiver_id = auth.uid())
  with check (receiver_id = auth.uid() and status in ('accepted', 'rejected'));

drop policy if exists "friend_requests_delete_involved" on public.friend_requests;
create policy "friend_requests_delete_involved"
  on public.friend_requests for delete
  to authenticated
  using (sender_id = auth.uid() or receiver_id = auth.uid());

-- friendships
drop policy if exists "friendships_select_own" on public.friendships;
create policy "friendships_select_own"
  on public.friendships for select
  to authenticated
  using (user_id = auth.uid());

-- conversations
drop policy if exists "conversations_select_member" on public.conversations;
create policy "conversations_select_member"
  on public.conversations for select
  to authenticated
  using (public.is_conversation_member(id));

-- conversation_members
drop policy if exists "conversation_members_select_member" on public.conversation_members;
create policy "conversation_members_select_member"
  on public.conversation_members for select
  to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists "conversation_members_update_own_read" on public.conversation_members;
create policy "conversation_members_update_own_read"
  on public.conversation_members for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- messages
drop policy if exists "messages_select_member" on public.messages;
create policy "messages_select_member"
  on public.messages for select
  to authenticated
  using (public.is_conversation_member(conversation_id));

drop policy if exists "messages_insert_member" on public.messages;
create policy "messages_insert_member"
  on public.messages for insert
  to authenticated
  with check (
    public.is_conversation_member(conversation_id)
    and sender_id = auth.uid()
    and type in ('text', 'image', 'file')
  );

-- ----------------------------------------------------------------------------
-- 6. Storage Buckets & RLS
-- ----------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('chat-media', 'chat-media', false, 20971520),
  ('avatars', 'avatars', true, 5242880)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit;

-- chat-media: path format "<conversation_id>/<filename>"
drop policy if exists "chat_media_select_member" on storage.objects;
create policy "chat_media_select_member"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_conversation_member(((storage.foldername(name))[1])::uuid)
  );

drop policy if exists "chat_media_insert_member" on storage.objects;
create policy "chat_media_insert_member"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.is_conversation_member(((storage.foldername(name))[1])::uuid)
  );

-- avatars: path format "<user_id>/<filename>"
drop policy if exists "avatars_select_public" on storage.objects;
create policy "avatars_select_public"
  on storage.objects for select
  to public
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ----------------------------------------------------------------------------
-- 7. Realtime Publication
-- ----------------------------------------------------------------------------

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversation_members'
  ) then
    alter publication supabase_realtime add table public.conversation_members;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'friend_requests'
  ) then
    alter publication supabase_realtime add table public.friend_requests;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'friendships'
  ) then
    alter publication supabase_realtime add table public.friendships;
  end if;
end $$;
