FROM python:3.13-slim
WORKDIR /app
ENV OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY --chown=10001:10001 models models
COPY --chown=10001:10001 data data
COPY --chown=10001:10001 web web
COPY --chown=10001:10001 app.py .
USER 10001
EXPOSE 8000
CMD ["sh","-c","exec python -m uvicorn app:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
