"""Execute the Python shown on the site against the supported PyPI release.

Shell training/upload commands are parsed by the real release CLI; expensive
training and public submissions are deliberately not run. Upload previews run
locally against the downloaded release checkpoint. No credentials are needed.
"""
from contextlib import redirect_stdout
from html.parser import HTMLParser
from importlib.metadata import version
from io import StringIO
from pathlib import Path
import os
import shlex
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]

class Examples(HTMLParser):
    def __init__(self):
        super().__init__()
        self.snippets = {}
        self.current = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        if tag == "code" and ("data-example" in values or values.get("id") == "expected-ranking"):
            self.current = values["id"]
            self.snippets[self.current] = [values.get("data-example", "expected"), ""]

    def handle_data(self, data):
        if self.current:
            self.snippets[self.current][1] += data

    def handle_endtag(self, tag):
        if tag == "code":
            self.current = None


def main():
    assert version("imrnns") == "0.3.2", "Install imrnns[train,eval]==0.3.2 before checking examples."
    from imrnns.cli import build_parser
    import numpy as np

    page = Examples()
    page.feed((ROOT / "index.html").read_text())
    assert len(page.snippets) == 13, f"Unexpected displayed example inventory: {list(page.snippets)}"
    namespace = {"__name__": "__website_examples__"}
    cli = build_parser()
    parsed_commands = []
    original_dir = Path.cwd()
    with tempfile.TemporaryDirectory(prefix="imrnns-examples-") as workdir:
        os.chdir(workdir)
        try:
            for example_id, (kind, source) in page.snippets.items():
                if kind == "python":
                    output = StringIO()
                    with redirect_stdout(output):
                        exec(compile(source, example_id, "exec"), namespace)
                    if example_id == "code-quick-start":
                        expected = page.snippets["expected-ranking"][1].strip().splitlines()
                        actual = output.getvalue().strip().splitlines()
                        # Permit floating point variation without weakening the ranking check.
                        assert len(actual) == len(expected) == 3
                        for got, wanted in zip(actual, expected):
                            got_fields, wanted_fields = got.split(" | "), wanted.split(" | ")
                            assert got_fields[:2] == wanted_fields[:2], (got, wanted)
                            for left, right in zip(got_fields[2:], wanted_fields[2:]):
                                assert abs(float(left.split("=")[1]) - float(right.split("=")[1])) < 0.0002, (got, wanted)
                    if example_id == "code-explain":
                        html = Path("imrnns-explanation.html").read_text()
                        assert "<" in html and len(html) > 100
                        explanation = namespace["explanation"]
                        assert np.asarray(explanation.query_modulation).size == 384
                        assert np.asarray(explanation.document_modulation).size == 384
                        assert explanation.query_tokens and explanation.document_tokens
                    if example_id == "code-embeddings":
                        text_results = namespace["results"]
                        vector_results = namespace["vector_results"]
                        assert [r.document_id for r in text_results] == [r.document_id for r in vector_results]
                        np.testing.assert_allclose([r.adapted_score for r in text_results], [r.adapted_score for r in vector_results], atol=1e-5)
                    if example_id == "code-local":
                        for adapter_name in ("local_adapter", "offline_adapter"):
                            results = namespace[adapter_name].rank(query=namespace["CLAIM"], documents=list(namespace["DOCUMENTS"].values()), top_k=3)
                            assert [r.index for r in results] == [0, 1, 2]
                    print(f"PASS execute {example_id}")
                elif kind == "install":
                    assert "imrnns" in source and "==0.3.2" in source
                    print(f"PASS release pin {example_id}")
                elif kind == "shell":
                    for command in source.replace("\\\n", " ").splitlines():
                        if not command.strip() or command.lstrip().startswith("#"):
                            continue
                        args = shlex.split(command)
                        assert args[0] == "imrnns"
                        parsed = cli.parse_args(args[1:])
                        parsed_commands.append(parsed)
                        if args[1] == "download":
                            subprocess.run([sys.executable, "-m", "imrnns", *args[1:]], check=True, capture_output=True, text=True)
                        if args[1] == "upload" and "--dry-run" in args:
                            checkpoint = namespace["downloaded"].checkpoint_path
                            preview = subprocess.run([sys.executable, "-m", "imrnns", "upload", str(checkpoint), "--dry-run"], check=True, capture_output=True, text=True)
                            assert "model.pt" in preview.stdout, preview.stdout
                    print(f"PASS release CLI {example_id}")
        finally:
            os.chdir(original_dir)
    pipeline = parsed_commands[:4]  # download, cache, train, evaluate
    cache, train, evaluate = pipeline[1:]
    assert cache.cache_dir == train.cache_dir == evaluate.cache_dir
    assert cache.datasets_dir == train.datasets_dir == evaluate.datasets_dir
    assert evaluate.checkpoint == train.output_dir / "imrnns-minilm-scifact.pt"
    print("PASS cache, training, and evaluation paths agree")
    print("All displayed Python examples executed; all shell examples accepted by IMRNNs 0.3.2.")

if __name__ == "__main__":
    main()
