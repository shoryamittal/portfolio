"""AWS Lambda entrypoint. The API process reads a short-lived cached DB secret."""
import json
import os
import time
import boto3
from mangum import Mangum
from psycopg.conninfo import make_conninfo
from .server import app

asgi = Mangum(app, lifespan="off")
expires = 0

def handle(event, context):
    global expires
    if time.monotonic() >= expires:
        client = boto3.client("secretsmanager")
        result = client.get_secret_value(SecretId=os.environ["DATABASE_SECRET"])
        secret = json.loads(result["SecretString"])
        os.environ["DATABASE_URL"] = make_conninfo(
            host=os.environ["PROXY_HOST"], port=5432, dbname=os.environ["DB_NAME"],
            user=secret["username"], password=secret["password"],
            sslmode="verify-full", sslrootcert="system", connect_timeout=4,
        )
        expires = time.monotonic() + 60
    return asgi(event, context)
