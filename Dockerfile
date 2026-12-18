FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PORT=3000 \
    PYTHONPATH=/app

WORKDIR /app

COPY backend/requirements.prod.txt /app/requirements.prod.txt
RUN pip install --no-cache-dir -r /app/requirements.prod.txt

COPY backend/app /app/app

RUN useradd --create-home --shell /bin/sh appuser && chown -R appuser:appuser /app
USER appuser

EXPOSE 3000

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-3000}"]
