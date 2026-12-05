import argparse
import importlib.machinery
import importlib.util
from pathlib import Path
import sys

loader = importlib.machinery.SourceFileLoader("crv_shared", str(Path.home() / ".local/bin/crv-local"))
spec = importlib.util.spec_from_loader(loader.name, loader)
runtime = importlib.util.module_from_spec(spec)
loader.exec_module(runtime)
source, destination, prompt, model, overwrite = sys.argv[1:]
out = Path(destination)
report = out / "analysis.md"
if overwrite != "1" and report.is_file() and report.stat().st_size:
    sys.exit(0)
args = argparse.Namespace(model=model or None, config=None, server=None)
runtime.apply_model_config(args, "crv")
runtime.preflight_model(args.server, args.model, args.model_settings)
with runtime.local_model(args.server, args.model, args.model_settings) as active:
    result = runtime.ask(args.server, active, [
        {"type": "text", "content": prompt or "Describe this screenshot accurately."},
        runtime.image_part(Path(source))
    ], 1200, label="screenshot")
out.mkdir(parents=True, exist_ok=True)
temporary = out / "analysis.tmp"
temporary.write_text(result)
temporary.replace(report)
