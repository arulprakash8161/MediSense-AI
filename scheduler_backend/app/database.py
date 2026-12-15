from supabase import Client, create_client

from app.config import get_settings

_supabase_client: Client | None = None


def init_supabase_client() -> Client:
    """Initialize the official Supabase Python client using the service role key."""
    global _supabase_client
    if _supabase_client is not None:
        return _supabase_client

    settings = get_settings()
    _supabase_client = create_client(
        settings.supabase_url,
        settings.supabase_service_role_key,
    )
    return _supabase_client


def get_supabase_client() -> Client:
    """Return the initialized Supabase client."""
    if _supabase_client is None:
        return init_supabase_client()
    return _supabase_client
