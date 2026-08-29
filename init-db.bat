@echo off
if not exist .env (
  copy .env.example .env
  echo Created .env from .env.example. Edit DB credentials before continuing.
)
call npm run db:init
