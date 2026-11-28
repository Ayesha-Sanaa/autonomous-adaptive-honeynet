FROM python:3.12-slim
RUN pip install --no-cache-dir impacket==0.12.0 && useradd -m -u 10002 smbdecoy
WORKDIR /app
COPY server.py /app/server.py
USER 10002
EXPOSE 4445 8092
CMD ["python3", "/app/server.py"]
