import importlib.machinery
import importlib.util
import json
import sys
from pathlib import Path

loader = importlib.machinery.SourceFileLoader("crv_shared", str(Path.home() / ".local/bin/crv-local"))
spec = importlib.util.spec_from_loader(loader.name, loader)
runtime = importlib.util.module_from_spec(spec)
sys.modules[loader.name] = runtime
loader.exec_module(runtime)
profiles = {}
models = set()
for profile in ("crv", "cvv"):
    config = runtime.load_model_profile(profile, sys.argv[1] if len(sys.argv) > 1 else None)
    profiles[profile] = {key: config[key] for key in ("model", "server", "whisper_model", "output_dir") if key in config}
    for root in runtime.model_roots(config):
        if not root.is_dir():
            continue
        for path in root.rglob("*.gguf"):
            if "mmproj" not in path.name.lower() and any(path.parent.glob("*mmproj*.gguf")):
                models.add(path.stem)
print(json.dumps({"profiles": profiles, "models": sorted(models)}, default=str))
