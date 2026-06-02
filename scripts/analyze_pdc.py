import openpyxl, json
from pathlib import Path

path = r"C:\Users\firei\Downloads\PDC base formula.xlsx"
wb = openpyxl.load_workbook(path, data_only=True)

print("=== SHEET NAMES ===")
print(wb.sheetnames)

for sname in wb.sheetnames:
    ws = wb[sname]
    print(f"\n{'='*60}")
    print(f"=== SHEET: {sname} ===")
    print(f"Dimensions: {ws.dimensions}")
    print(f"Rows: {ws.max_row}, Cols: {ws.max_column}")
    print(f"\n--- Full Content ---")
    for row_idx, row in enumerate(ws.iter_rows(min_row=1, max_row=ws.max_row, values_only=False), 1):
        vals = []
        for cell in row:
            v = cell.value
            if v is not None:
                vals.append(f"{cell.coordinate}={v!r}")
        if vals:
            print(f"  Row {row_idx}: {' | '.join(vals)}")

print("\n\n=== WITH FORMULAS ===")
wb2 = openpyxl.load_workbook(path, data_only=False)
for sname in wb2.sheetnames:
    ws2 = wb2[sname]
    print(f"\n--- SHEET: {sname} (formulas) ---")
    for row_idx, row in enumerate(ws2.iter_rows(min_row=1, max_row=ws2.max_row, values_only=False), 1):
        vals = []
        for cell in row:
            if cell.value is not None:
                vals.append(f"{cell.coordinate}={cell.value!r}")
        if vals:
            print(f"  Row {row_idx}: {' | '.join(vals)}")
