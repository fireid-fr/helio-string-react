#!/usr/bin/env python3
"""Extract text from all PDFs in a folder."""
import json, sys
from pathlib import Path
import pdfplumber

folder = Path(sys.argv[1])
result = {}

pdfs = sorted(list(folder.glob("*.pdf")) + list(folder.glob("*.PDF")))
print(f"Found {len(pdfs)} PDF files")

for p in pdfs:
    try:
        with pdfplumber.open(p) as pdf:
            text = ""
            for page in pdf.pages:
                t = page.extract_text() or ""
                text += t + "\n"
            result[p.name] = text.strip()
            print(f"  {p.name}: {len(text):,} chars, {len(pdf.pages)} pages")
    except Exception as e:
        print(f"  !! {p.name}: {e}", file=sys.stderr)
        result[p.name] = ""

out_path = Path(__file__).parent / "ded_pdf_text.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(result, f, indent=2, ensure_ascii=False)

print(f"\nSaved: {out_path}")
print(f"Total text: {sum(len(v) for v in result.values()):,} chars")
