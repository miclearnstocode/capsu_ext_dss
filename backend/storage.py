import os
from pathlib import Path


UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", Path(__file__).parent / "uploads")).resolve()
