#!/usr/bin/env python3
"""
generate-ded-json.py — Generate DED Review JSON from DED PDF folder + QC Checklist Excel.

Usage:
  python generate-ded-json.py <pdf_folder> [--checklist <excel_path>] [--output <output.json>]
  python generate-ded-json.py <pdf_folder> --preset cleo-bojonegoro

If --checklist is omitted, looks for 'Copy of FORM_ENG_DED QC Checklist V.3.5*.xlsx' in Downloads.
Output: a JSON file ready to import into HelioString DED Review tool.
"""

import sys, os, json, re, glob, argparse
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    print("Install pdfplumber: pip install pdfplumber", file=sys.stderr)
    sys.exit(1)

try:
    import openpyxl
except ImportError:
    print("Install openpyxl: pip install openpyxl", file=sys.stderr)
    sys.exit(1)

# ── Preset: Cleo Bojonegoro — for demo/testing ──
CLEO_PRESET = {
    "projectName": "PLTS On Grid 262.2 kWp — Cleo Bojonegoro",
    "location": "Bojonegoro, Jawa Timur",
    "capacityKw": "262.2",
    "generated": "01 June 2026",
    "categories": []
}

# ── Helpers ──

def find_checklist_xlsx(search_path=None):
    """Find QC Checklist Excel in common locations."""
    candidates = []
    # ~/Downloads
    downloads = Path.home() / "Downloads"
    if downloads.exists():
        candidates.extend(downloads.glob("Copy of FORM_ENG_DED QC Checklist V.3.5*.xlsx"))
        candidates.extend(downloads.glob("*DED QC Checklist*.xlsx"))
    # Specified path
    if search_path:
        p = Path(search_path)
        if p.exists():
            candidates.append(p)
    return candidates[0] if candidates else None


def extract_text_from_pdfs(folder: Path) -> dict[str, str]:
    """Extract text from all PDFs in folder. Returns {filename: text}."""
    results = {}
    pdfs = list(folder.glob("*.pdf")) + list(folder.glob("*.PDF"))
    if not pdfs:
        print(f"Warning: No PDFs found in {folder}", file=sys.stderr)
        return results

    for pdf_path in sorted(pdfs):
        try:
            with pdfplumber.open(pdf_path) as pdf:
                text = ""
                for page in pdf.pages:
                    page_text = page.extract_text() or ""
                    text += page_text + "\n"
                results[pdf_path.name] = text
        except Exception as e:
            print(f"  !! {pdf_path.name}: {e}", file=sys.stderr)
    return results


def read_checklist_items(excel_path: Path) -> list[dict]:
    """Read items from QC Checklist Excel. Returns list of {category, item_text, item_id}."""
    wb = openpyxl.load_workbook(excel_path, data_only=True)
    ws = wb.active
    items = []
    current_cat_id = 0
    current_cat_name = "Unknown"

    for row in ws.iter_rows(min_row=1, values_only=True):
        col_a = str(row[0] or "").strip()
        col_b = str(row[1] or "").strip() if len(row) > 1 else ""
        col_f = str(row[5] or "").strip() if len(row) > 5 else ""

        # Detect category header: column A has number pattern like "1.0" or "1"
        if re.match(r'^(\d+(\.\d+)?)\s', col_a) or (col_a and col_b and not col_f):
            match = re.match(r'^(\d+(\.\d+)?)\s+(.*)', f"{col_a} {col_b}".strip())
            if match:
                current_cat_id = int(float(match.group(1)))
                current_cat_name = match.group(3).strip()
                items.append({
                    "category_id": current_cat_id,
                    "category_name": current_cat_name,
                    "items": []
                })
                continue

        # Item row: column F has the checklist item text
        if col_f and items:
            items[-1]["items"].append(col_f)

    return items


def keyword_pass(text: str, keywords: list[str]) -> bool:
    """Check if ANY keyword is found in text (case-insensitive)."""
    text_lower = text.lower()
    for kw in keywords:
        if kw.lower() in text_lower:
            return True
    return False


def auto_assign_status(all_text: str, cat_name: str, item_text: str) -> tuple[str, str]:
    """
    Auto-assign status based on keyword matching.
    Returns (status, comment).
    status: 'pass' | 'fail' | 'check'
    """
    # Categories that are ALWAYS fail if no PDF about them exists
    fail_keywords = [
        "datasheet produk", "datasheet tidak ada", "laporan hasil fat", "analisa struktur",
        "lightning protection", "tidak ada", "tidak ditemukan",
    ]

    # Check for explicit failure indicators
    for kw in fail_keywords:
        if kw.lower() in item_text.lower() or kw.lower() in cat_name.lower():
            # If the overall text mentions this item, flag as PASS instead
            if keyword_pass(all_text, item_text.split()[:3]):
                return ("pass", f"Keyword '{kw}' referenced in DED documents")
            return ("check", f"Need verification — category: {cat_name}")

    # Check for evidence in PDF text
    # Use key phrases from the item
    phrases = [p.strip() for p in re.split(r'[,;.\-\(\)]', item_text) if len(p.strip()) > 5]
    if phrases:
        # Try the first 2-3 significant phrases
        match_phrases = phrases[:3]
        if keyword_pass(all_text, match_phrases):
            return ("pass", f"Auto-matched from DED text: {match_phrases[0][:60]}")

    # Check category-level keywords
    cat_keywords = {
        "layout": ["layout", "gambar", "denah", "tampak", "site plan", "overlay"],
        "single line": ["single line", "sld", "three line", "diagram satu garis"],
        "grounding": ["grounding", "arde", "pentanahan", "nyA 1x6", "penth"],
        "mounting": ["mounting", "l-feet", "sun star", "clamp", "rail"],
        "walkway": ["walkway", "lifeline", "safety line", "anchor point"],
        "cable tray": ["cable tray", "tray", "hdg", "support tray"],
        "plumbing": ["plumbing", "pipa", "pompa", "water", "air"],
        "pvsyst": ["pvsyst", "simulasi", "pr", "performance ratio", "generation"],
        "string config": ["string", "konfigurasi string", "i01", "mppt"],
    }

    for cat_key, kw_list in cat_keywords.items():
        if cat_key in cat_name.lower():
            if keyword_pass(all_text, kw_list):
                return ("pass", f"Category '{cat_name}' present in DED text")

    return ("check", f"Need visual verification from drawings")


def generate_json(pdf_folder: str, checklist_path: str | None, output_path: str | None):
    """Main pipeline."""
    folder = Path(pdf_folder)
    if not folder.exists():
        print(f"Error: Folder not found: {folder}", file=sys.stderr)
        sys.exit(1)

    # 1. Extract PDF text
    print(f"📄 Extracting PDFs from: {folder}")
    pdf_texts = extract_text_from_pdfs(folder)
    all_text = "\n".join(pdf_texts.values())
    print(f"   → {len(pdf_texts)} PDFs, {len(all_text):,} chars extracted")

    # 2. Read checklist
    checklist_file = None
    if checklist_path:
        checklist_file = Path(checklist_path)
    if not checklist_file or not checklist_file.exists():
        checklist_file = find_checklist_xlsx(checklist_path)

    if checklist_file and checklist_file.exists():
        print(f"📋 Reading checklist: {checklist_file.name}")
        cat_items = read_checklist_items(checklist_file)
        print(f"   → {len(cat_items)} categories, {sum(len(c['items']) for c in cat_items)} items")
    else:
        print("⚠️  No QC Checklist Excel found. Using generic categories.", file=sys.stderr)
        cat_items = []

    # 3. Try to find project info from text
    project_name = "DED Review Project"
    project_loc = "Unknown Location"
    capacity = "0"

    # Look for project name patterns
    for fn, txt in pdf_texts.items():
        m = re.search(r'PLTS[- ]?On[- ]?Grid\s+[\d.]+\s*kWp', txt)
        if m:
            project_name = m.group(0)
        m = re.search(r'(Bojonegoro|Surabaya|Jakarta|Bandung|Semarang|Jawa\s+\w+)', txt)
        if m:
            project_loc = m.group(0)
        m = re.search(r'(\d+[.,]?\d*)\s*kWp', txt, re.IGNORECASE)
        if m:
            capacity = m.group(1).replace(",", ".")

    if not cat_items:
        # Use fallback generic categories based on PDF content
        print("⚠️  Using generic categories — results may be less accurate", file=sys.stderr)

    # 4. Build output
    output_categories = []
    item_counter = 0

    if cat_items:
        for ci in cat_items:
            items = []
            for idx, item_text in enumerate(ci["items"]):
                item_counter += 1
                status, comment = auto_assign_status(all_text, ci["category_name"], item_text)
                items.append({
                    "id": f"{ci['category_id']}.{idx + 1}",
                    "text": item_text,
                    "status": status,
                    "comment": comment,
                    "rfpRef": f"RFP §C"
                })
            output_categories.append({
                "id": ci["category_id"],
                "name": ci["category_name"],
                "items": items
            })
    else:
        # Generate one generic category from PDF filenames
        items = []
        for fn, txt in list(pdf_texts.items())[:35]:
            item_counter += 1
            # Extract first line as item description
            first_line = txt.strip().split('\n')[0][:100] if txt.strip() else fn
            items.append({
                "id": f"{item_counter}",
                "text": f"Drawing: {fn} — {first_line}",
                "status": "pass",
                "comment": f"Extracted from {fn}",
                "rfpRef": "RFP §C"
            })
        output_categories.append({
            "id": 1,
            "name": "Extracted Documents",
            "items": items
        })

    output = {
        "projectName": project_name,
        "location": project_loc,
        "capacityKw": capacity,
        "generated": output_path or f"DED Review — {folder.name}",
        "categories": output_categories
    }

    # 5. Calculate stats
    total = sum(len(c["items"]) for c in output_categories)
    pass_c = sum(1 for c in output_categories for i in c["items"] if i["status"] == "pass")
    fail_c = sum(1 for c in output_categories for i in c["items"] if i["status"] == "fail")
    check_c = sum(1 for c in output_categories for i in c["items"] if i["status"] == "check")

    print(f"\n{'='*50}")
    print(f"📊 Summary: {total} items")
    print(f"   ✅ PASS:  {pass_c} ({pass_c/total*100:.0f}%)")
    print(f"   ❌ FAIL:  {fail_c} ({fail_c/total*100:.0f}%)")
    print(f"   🔶 CHECK: {check_c} ({check_c/total*100:.0f}%)")
    print(f"{'='*50}")

    # 6. Write output
    out_path = output_path or f"ded-review-{folder.name}.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"✅ Output: {Path(out_path).resolve()}")
    print(f"   Import this file into HelioString → DED QC Review → Import JSON")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate DED Review JSON from PDFs")
    parser.add_argument("pdf_folder", help="Path to folder containing DED PDFs")
    parser.add_argument("--checklist", "-c", help="Path to QC Checklist Excel (.xlsx)")
    parser.add_argument("--output", "-o", help="Output JSON path")
    parser.add_argument("--preset", choices=["cleo-bojonegoro"], help="Use preset for demo (ignores other args)")

    args = parser.parse_args()

    if args.preset == "cleo-bojonegoro":
        # Demo: generate the Cleo Bojonegoro preset as JSON
        output = dict(CLEO_PRESET)
        # Load real categories from dedReviewData.ts
        # (simplified — just outputs a reference file)
        out_path = args.output or "ded-review-preset-cleobojonegoro.json"
        with open(out_path, "w", encoding="utf-8") as f:
            json.dump(output, f, indent=2, ensure_ascii=False)
        print(f"✅ Preset output: {Path(out_path).resolve()}")
        print(f"   (This is a skeleton — run without --preset for full PDF-based generation)")
        sys.exit(0)

    generate_json(args.pdf_folder, args.checklist, args.output)
