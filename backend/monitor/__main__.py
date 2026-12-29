import os
import secrets

import uvicorn

if __name__ == "__main__":
    if not os.getenv("VAULT_MONITOR_KEY"):
        os.environ["VAULT_MONITOR_KEY"] = secrets.token_urlsafe(32)
        print(
            "Local monitor key (valid until restart):",
            os.environ["VAULT_MONITOR_KEY"],
            flush=True,
        )
    uvicorn.run("monitor.server:app", host="127.0.0.1", port=8022)
