FROM python:3.12-slim
RUN pip install --no-cache-dir pyftpdlib==1.5.10 && useradd -m -u 10001 ftpdecoy
WORKDIR /app
COPY server.py /app/server.py
USER 10001
EXPOSE 2121 30000-30009
CMD ["python3", "/app/server.py"]
