import argparse
import importlib.machinery
import importlib.util
from pathlib import Path
import sys

loader = importlib.machinery.SourceFileLoader("crv_shared", str(Path.home() / ".local/bin/crv-local"))
spec = importlib.util.spec_from_loader(loader.name, loader)
runtime = importlib.util.module_from_spec(spec)
sys.modules[loader.name] = runtime
loader.exec_module(runtime)
source, destination, prompt, model, overwrite, server, *config = sys.argv[1:]
out = Path(destination)
report = out / "analysis.md"
if overwrite != "1" and report.is_file() and report.stat().st_size:
    sys.exit(0)
args = argparse.Namespace(model=model or None, config=(config[0] or None) if config else None, server=server or None)
runtime.apply_model_config(args, "crv")
runtime.preflight_model(args.server, args.model, args.model_settings)
with runtime.local_model(args.server, args.model, args.model_settings) as active:
    result = runtime.ask(args.server, active, [
        {"type": "text", "content": prompt or "Describe this screenshot accurately."},
        *([{"type": "text", "content": Path(source).read_text()}] if Path(source).suffix == ".txt" else [runtime.image_part(Path(source))])
    ], 1200, label="screenshot")
out.mkdir(parents=True, exist_ok=True)
temporary = out / "analysis.tmp"
temporary.write_text(result)
temporary.replace(report)
