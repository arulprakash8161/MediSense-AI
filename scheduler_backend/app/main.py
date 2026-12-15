from contextlib import asynccontextmanager
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import init_supabase_client
from app.routes.auth import router as auth_router
from app.routes.prescriptions import router as prescriptions_router
from app.routes.reminders import router as reminders_router
from app.scheduler import generate_daily_doses, start_scheduler, stop_scheduler

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = init_supabase_client()
    generate_daily_doses(client)
    start_scheduler(client)
    try:
        yield
    finally:
        stop_scheduler()


settings = get_settings()

app = FastAPI(
    title="MediSense Patient Medication Scheduling & Extraction API",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(reminders_router)
app.include_router(prescriptions_router)
