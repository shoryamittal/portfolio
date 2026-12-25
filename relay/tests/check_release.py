"""Fail a release if either Hermes bundle lost its workspace or monitoring URL."""
import os
from pathlib import Path
from urllib.parse import urlsplit

def validate(root):
    for platform in ("ios", "android"):
        bundles=list((root/"_expo"/"static"/"js"/platform).glob("*.hbc"))
        if len(bundles)!=1:
            raise ValueError(f"Expected one {platform} bundle")
        raw=bundles[0].read_bytes()
        for name in ("EXPO_PUBLIC_RELAY_API","EXPO_PUBLIC_SENTRY_DSN"):
            value=os.environ[name]
            parsed=urlsplit(value)
            if parsed.scheme!="https" or not parsed.hostname or value.encode() not in raw:
                raise ValueError(f"{platform}: missing or invalid {name}. Rebuild with --clear")
        print(f"{platform}: workspace and monitoring configuration present")

if __name__=="__main__":
    validate(Path("dist/release"))
