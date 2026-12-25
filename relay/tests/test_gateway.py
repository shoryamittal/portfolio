"""Exercise the Lambda event shape without AWS credentials or real customer records."""
import json
import os
from unittest import TestCase
from unittest.mock import patch
from api import handler

class Gateway(TestCase):
    def setUp(self):
        handler.expires=0
        self.event={"version":"2.0","rawPath":"/health","rawQueryString":"",
                    "headers":{"host":"relay.test"},
                    "requestContext":{"http":{"method":"GET","path":"/health","sourceIp":"127.0.0.1"}}}
        ctx=patch.dict(os.environ, DATABASE_SECRET="fake",PROXY_HOST="db.test",DB_NAME="practice")
        ctx.start()
        self.addCleanup(ctx.stop)
        self.addCleanup(setattr,handler,"expires",0)

    @patch("api.handler.boto3.client")
    def test_health_and_secret_cache(self, client):
        client.return_value.get_secret_value.return_value={"SecretString":json.dumps({"username":"test","password":"fake"})}
        for _ in range(2):
            out=handler.handle(self.event,None)
            self.assertEqual(out["statusCode"],200)
            self.assertEqual(json.loads(out["body"]),{"ok":True})
        self.assertIn("sslmode=verify-full",os.environ["DATABASE_URL"])
        client.return_value.get_secret_value.assert_called_once_with(SecretId="fake")

    @patch("api.handler.boto3.client")
    def test_no_fallback_when_secret_unavailable(self, client):
        client.return_value.get_secret_value.side_effect=RuntimeError("unavailable")
        with self.assertRaises(RuntimeError):
            handler.handle(self.event,None)
        self.assertEqual(handler.expires,0)
