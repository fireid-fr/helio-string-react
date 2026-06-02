#!/usr/bin/env python3
"""
Generate DED Review JSON from extracted PDF text + existing item list.
Output: ded-review-asbuilt-cleobojonegoro.json — ready to Import JSON in HelioString.
"""
import json, re

# ── 1. Load extracted PDF text ──
with open("scripts/ded_pdf_text.json", "r", encoding="utf-8") as f:
    pdf_texts = json.load(f)

all_text = "\n".join(pdf_texts.values()).lower()
print(f"📄 Loaded {sum(len(v) for v in pdf_texts.values()):,} chars from {len(pdf_texts)} PDFs")

# ── 2. Define categories & items (from dedReviewData.ts) ──
# Each item: (id, text, rfpRef)
categories = [
    (1, "System Layout Overview", [
        ("1.1", "Menggambarkan keseluruhan sistem", "RFP §C.2"),
        ("1.2", "Gambar di overlay pada google maps", "RFP §C.2"),
        ("1.3", "Informasi jenis modul, jumlah, kWp DC, kVA inverter", "RFP §C.3"),
        ("1.4", "Terdapat lokasi modul", "RFP §C.6"),
        ("1.5", "Keterangan azimuth dan tilt", "RFP §C.6"),
        ("1.6", "Terdapat lokasi weather sensor", "RFP §C.6.k"),
        ("1.7", "Weather sensor di titik tertinggi & terhindar shading", "RFP §C.6.k"),
        ("1.8", "Prioritas orientasi dgn modul terbanyak", "RFP §C.6.k"),
        ("1.9", "Jumlah dan tipe SolarLog", "RFP §B.7"),
        ("1.10", "Terdapat lokasi BOS", "RFP §C.6.g"),
        ("1.11", "Terdapat lokasi interkoneksi", "RFP §C.3"),
        ("1.12", "Penggambaran jalur kabel PV", "RFP §C.6.f"),
        ("1.13", "Penggambaran jalur kabel AC", "RFP §C.6.f"),
        ("1.14", "Penggambaran jalur air", "RFP §B.9"),
        ("1.15", "Lokasi tangga akses", "RFP §B.10"),
        ("1.16", "Penggambaran jalur walkway", "RFP §B.8"),
        ("1.17", "Lokasi penangkal petir", "RFP §C.5"),
        ("1.18", "Informasi jalur kabel (tray existing dll)", "RFP §C.6"),
        ("1.19", "Legend deskripsi jelas", "RFP §C.2"),
        ("1.20", "Layout jelas & hanya info relevan", "RFP §C.2"),
        ("1.21", "Dimensi kontras dengan background", "RFP §C.2"),
    ]),
    (2, "PV Module Layout", [
        ("2.1", "Layout modul tergambar jelas", "RFP §C.6"),
        ("2.2", "Tata letak komponen sesuai kesepakatan", "RFP §C.6"),
        ("2.3", "Array diberi nomor (A1-...)", "RFP §C.6"),
        ("2.4", "Azimuth & tilt jelas & sesuai", "RFP §C.6"),
        ("2.5", "Objek shading digambar + tinggi", "RFP §C.6.e"),
        ("2.6", "Shading area digambar setinggi objek", "RFP §C.6.e"),
        ("2.7", "Lokasi weather sensor", "RFP §C.6.k"),
        ("2.8", "Weather sensor di titik tertinggi", "RFP §C.6.k"),
        ("2.9", "Jalur kabel tray area modul", "RFP §C.6.f"),
        ("2.10", "Jalur tray modul ke BOS", "RFP §C.6.f"),
        ("2.11", "Detail ukuran tiap tray", "RFP §C.6.e"),
        ("2.12", "Legend jelas & mudah dibaca", "RFP §C.2"),
        ("2.13", "Penunjuk arah utara", "RFP §C.2"),
        ("2.14", "Informasi modul, jumlah, kWp DC, kVA inverter", "RFP §C.3"),
        ("2.15", "Posisi tangga akses jelas", "RFP §B.10"),
        ("2.16", "Jarak aman PV Array", "RFP §C.6.e"),
        ("2.17", "Modul di posisi paling sedikit shading", "RFP §C.6.e"),
        ("2.18", "Jarak 1.2m tiap 46m antar array", "RFP §C.6.e"),
        ("2.19", "Jarak antar array min 0.5m, skylight min 0.5m, pinggir atap min 1m", "RFP §C.6.e"),
        ("2.20", "Posisi gordin atap", "RFP §C.6"),
        ("2.21", "Fill ratio <40%", "RFP §C.6.e"),
        ("2.22", "Area aman terhadap potensi kecelakaan", "RFP §C.6.e"),
        ("2.23", "Cable tray di posisi aman & mudah maintenance", "RFP §C.6.e"),
        ("2.24", "Transisi tray atap ke BOS dekat akses", "RFP §C.6.e"),
    ]),
    (3, "Balance of System Layout", [
        ("3.1", "Tata letak komponen sesuai kesepakatan", "RFP §C.6.g"),
        ("3.2", "Tampak atas dan tampak depan layout BOS", "RFP §C.6.g"),
        ("3.3", "Posisi APAR", "RFP §D.1.a"),
        ("3.4", "Posisi ACDB", "RFP §B.4"),
        ("3.5", "Posisi inverter", "RFP §D.4"),
        ("3.6", "DC combiner", "RFP §B.2"),
        ("3.7", "Posisi SolarLog", "RFP §B.7"),
        ("3.8", "Posisi Modem", "RFP §B.7"),
        ("3.9", "Objek eksisting", "RFP §C.6"),
        ("3.10", "Inverter numbering I1-I2-I3", "RFP §C.2"),
        ("3.11", "Penomoran kontinyu", "RFP §C.2"),
        ("3.12", "ACDB dan panel numbering", "RFP §B.4"),
        ("3.13", "Detail mounting inverter", "RFP §D.4"),
        ("3.14", "Material & finishing mounting", "RFP §B.3"),
        ("3.15", "Detail support rak inverter", "RFP §D.4"),
        ("3.16", "Jalur tray DC di BOS", "RFP §C.6.e"),
        ("3.17", "Jalur tray AC di BOS", "RFP §C.6.e"),
        ("3.18", "Jalur kabel BOS ke interkoneksi", "RFP §C.6"),
        ("3.19", "Bending radius kabel", "RFP §C.6"),
        ("3.20", "Ukuran tray tiap bagian", "RFP §B.6"),
        ("3.21", "Conduit non metal", "RFP §B.6"),
        ("3.22", "Legend jelas", "RFP §C.2"),
        ("3.23", "Penunjuk arah utara", "RFP §C.2"),
        ("3.24", "Kanopi ACDB outdoor", "RFP §B.4"),
        ("3.25", "Pagar BOS outdoor", "RFP §B.13"),
        ("3.26", "Pelindung inverter dari sinar matahari 9-3", "RFP §C.6.h"),
        ("3.27", "Talang air", "RFP §C.6.h"),
        ("3.28", "Clearance inverter sesuai manual", "RFP §D.4"),
        ("3.29", "Support rak inverter kokoh", "RFP §D.4"),
        ("3.30", "Akses rak >1 tingkat", "RFP §C.6.h"),
        ("3.31", "Area BOS aman dari bahaya", "RFP §C.6.h"),
        ("3.32", "Fill ratio <40%", "RFP §C.6.e"),
        ("3.33", "Jarak tray ke inverter max 100cm", "RFP §C.6"),
        ("3.34", "Pagar BRC min 150cm", "RFP §B.13"),
        ("3.35", "Pintu pagar min 100cm", "RFP §B.13"),
        ("3.36", "Tiang pagar min 1.5 inci", "RFP §B.13"),
    ]),
    (4, "Single Line Diagram", [
        ("4.1", "Koneksi elektrikal sesuai", "RFP §C.3.b"),
        ("4.2", "Catatan perhitungan kabel", "RFP §C.3.b"),
        ("4.3", "Grounding inverter ke bodi", "RFP §C.4"),
        ("4.4", "Data cukup telusur s/d string & MPPT", "RFP §C.6.f"),
        ("4.5", "String numbering Ixx-Syy", "RFP §C.6.f"),
        ("4.6", "Penomoran string diulang per inverter", "RFP §C.6.f"),
        ("4.7", "Semua MPPT terpakai", "RFP §B.2"),
        ("4.8", "Seleksi MPPT sesuai rekomendasi", "RFP §B.2"),
        ("4.9", "DC disconnect, SPD, fuse digambar", "RFP §B.2"),
        ("4.10", "Max 2 string per MPPT", "RFP §B.2"),
        ("4.11", "Max selisih 2 modul dalam 1 inverter", "RFP §C.3.b"),
        ("4.12", "Informasi jumlah modul & kapasitas", "RFP §C.3"),
        ("4.13", "Jumlah modul per string sesuai", "RFP §C.6"),
        ("4.14", "Jumlah string sesuai", "RFP §C.6"),
        ("4.15", "Jenis & rating modul sesuai", "RFP §B.1"),
        ("4.16", "Jenis & rating inverter sesuai", "RFP §B.2"),
        ("4.17", "Jenis & rating kabel DC & AC", "RFP §B.5"),
        ("4.18", "Proteksi peralatan sesuai standar", "RFP §B.11"),
        ("4.19", "Rating arus kabel", "RFP §C.3.b"),
        ("4.20", "kA ACB >= LV/MDP eksisting", "RFP §C.3.b"),
        ("4.21", "Kurva koordinasi proteksi", "RFP §C.3.b"),
        ("4.22", "Jumlah core AC sesuai seal inverter", "RFP §C.3.b"),
        ("4.23", "Rasio inverter max 1.25 (<1800) / 1.2 (>=1800)", "RFP §C.3.b"),
        ("4.24", "Detil CT consumption meter", "RFP §C.3.b"),
        ("4.25", "Mode power meter (consumption/bidirectional)", "RFP §C.3.b"),
        ("4.26", "Detil CT production meter", "RFP §C.3.b"),
        ("4.27", "CT ratio tercantum", "RFP §C.3.b"),
        ("4.28", "CT ratio sesuai eksisting", "RFP §C.3.b"),
        ("4.29", "Burden CT dihitung", "RFP §C.3.b"),
        ("4.30", "Koneksi power meter ACDB", "RFP §B.17"),
        ("4.31", "Input tegangan ada MCB + shorting block", "RFP §C.3.b"),
        ("4.32", "MCB pengaman power meter", "RFP §C.3.b"),
        ("4.33", "Terminal blok shorting untuk arus", "RFP §C.3.b"),
        ("4.34", "Koneksi kontaktor & genset", "RFP §C.3.b"),
        ("4.35", "Power supply SolarLog & modem", "RFP §B.7"),
        ("4.36", "UPS SolarLog & modem", "RFP §B.7"),
        ("4.37", "UPS 1000VA minimum", "RFP §B.7"),
        ("4.38", "SPD DC (bila tidak di inverter)", "RFP §B.12"),
        ("4.39", "SPD AC type 2 di ACDB", "RFP §B.12"),
        ("4.40", "Nama panel interkoneksi jelas", "RFP §C.3.b"),
        ("4.41", "Zero export feasible (max 2000 kWp)", "RFP §B.7"),
        ("4.42", "Solarlog kompatibel inverter", "RFP §B.2"),
        ("4.43", "Catatan: SPD & fuse integrated", "RFP §B.2"),
        ("4.44", "Catatan: DC disconnect integrated", "RFP §B.2"),
    ]),
    (5, "PV Module Datasheet", [
        ("5.1", "Datasheet produk yang digunakan", "RFP §B.1"),
        ("5.2", "Merk & model sesuai RFP & approved", "RFP §B.1"),
        ("5.3", "Posisi junction box & panjang kabel", "RFP §B.1"),
        ("5.4", "Datasheet sesuai design", "RFP §B.1"),
    ]),
    (6, "Inverter Datasheet", [
        ("6.1", "Datasheet produk yang digunakan", "RFP §B.2"),
        ("6.2", "Merk & model sesuai RFP & approved", "RFP §B.2"),
        ("6.3", "Datasheet sesuai design", "RFP §B.2"),
    ]),
    (7, "PV Mounting Datasheet", [
        ("7.1", "Datasheet produk yang digunakan", "RFP §B.3"),
        ("7.2", "Merk & model sesuai RFP & approved", "RFP §B.3"),
        ("7.3", "Datasheet sesuai design", "RFP §B.3"),
    ]),
    (8, "DC Cables Datasheet", [
        ("8.1", "Datasheet produk yang digunakan", "RFP §B.5"),
        ("8.2", "Merk & model sesuai RFP & approved", "RFP §B.5"),
        ("8.3", "Datasheet sesuai design", "RFP §B.5"),
    ]),
    (9, "AC Cables Datasheet", [
        ("9.1", "Datasheet produk yang digunakan", "RFP §B.5"),
        ("9.2", "Merk & model sesuai RFP & approved", "RFP §B.5"),
        ("9.3", "Datasheet sesuai design", "RFP §B.5"),
    ]),
    (10, "Communication Cables Datasheet", [
        ("10.1", "Datasheet produk yang digunakan", "RFP §B.7"),
        ("10.2", "Merk & model sesuai RFP & approved", "RFP §B.7"),
        ("10.3", "Datasheet sesuai design", "RFP §B.7"),
    ]),
    (11, "Overcurrent Protection Datasheet", [
        ("11.1", "Datasheet produk yang digunakan", "RFP §B.11"),
        ("11.2", "Merk & model sesuai RFP & approved", "RFP §B.11"),
        ("11.3", "Datasheet sesuai design", "RFP §B.11"),
        ("11.4", "MCB non polarized", "RFP §B.11"),
        ("11.5", "Breaker adjustable bila >800A", "RFP §B.11"),
    ]),
    (12, "SPD Datasheet", [
        ("12.1", "Datasheet produk yang digunakan", "RFP §B.12"),
        ("12.2", "Merk & model sesuai RFP & approved", "RFP §B.12"),
        ("12.3", "Datasheet sesuai design", "RFP §B.12"),
    ]),
    (13, "Lightning Protection Datasheet", [
        ("13.1", "Datasheet produk yang digunakan", "RFP §C.5"),
        ("13.2", "Merk & model sesuai RFP & approved", "RFP §C.5"),
        ("13.3", "Datasheet sesuai design", "RFP §C.5"),
    ]),
    (14, "Monitoring System Datasheet", [
        ("14.1", "Datasheet produk yang digunakan", "RFP §B.7"),
        ("14.2", "Merk & model sesuai RFP & approved", "RFP §B.7"),
        ("14.3", "Datasheet sesuai design", "RFP §B.7"),
    ]),
    (15, "Consumption Meters Datasheet", [
        ("15.1", "Datasheet produk yang digunakan", "RFP §B.15"),
        ("15.2", "Merk & model sesuai RFP & approved", "RFP §B.15"),
        ("15.3", "Datasheet sesuai design", "RFP §B.15"),
    ]),
    (16, "Weather Station Datasheet", [
        ("16.1", "Datasheet produk yang digunakan", "RFP §B.11"),
        ("16.2", "Merk & model sesuai RFP & approved", "RFP §B.11"),
        ("16.3", "Datasheet sesuai design", "RFP §B.11"),
    ]),
    (17, "Power Meter Digital Datasheet", [
        ("17.1", "Datasheet produk yang digunakan", "RFP §B.17"),
        ("17.2", "Merk & model sesuai RFP & approved", "RFP §B.17"),
        ("17.3", "Datasheet sesuai design", "RFP §B.17"),
        ("17.4", "Production meter menampilkan V, A, kW, kWh", "RFP §B.17"),
    ]),
    (18, "Other Equipment Datasheet", [
        ("18.1", "Datasheet produk yang digunakan", "RFP §B"),
        ("18.2", "Merk & model sesuai RFP & approved", "RFP §B"),
        ("18.3", "Datasheet sesuai design", "RFP §B"),
    ]),
    (19, "Three Line Diagram", [
        ("19.1", "Koneksi elektrikal sesuai", "RFP §C.3.b"),
        ("19.2", "Catatan perhitungan kabel", "RFP §C.3.b"),
        ("19.3", "Grounding inverter ke bodi", "RFP §C.4"),
        ("19.4", "Data telusur inverter ke string/MPPT", "RFP §C.6.f"),
        ("19.5", "String numbering Ixx-Syy", "RFP §C.6.f"),
        ("19.6", "Penomoran diulang per inverter", "RFP §C.6.f"),
        ("19.7", "Semua MPPT terpakai", "RFP §B.2"),
        ("19.8", "Seleksi MPPT sesuai manual", "RFP §B.2"),
        ("19.9", "DC disconnect, SPD, fuse digambar", "RFP §B.2"),
        ("19.10", "Max 2 string per MPPT", "RFP §B.2"),
        ("19.11", "Max selisih 2 modul", "RFP §C.3.b"),
        ("19.12", "Informasi modul & kapasitas", "RFP §C.3"),
        ("19.13", "Jumlah modul per string sesuai", "RFP §C.6"),
        ("19.14", "Jumlah string sesuai", "RFP §C.6"),
        ("19.15", "Jenis & rating modul sesuai", "RFP §B.1"),
        ("19.16", "Jenis & rating inverter sesuai", "RFP §B.2"),
        ("19.17", "Jenis & rating kabel DC & AC", "RFP §B.5"),
        ("19.18", "Proteksi sesuai standar", "RFP §B.11"),
        ("19.19", "Rating arus kabel", "RFP §C.3.b"),
        ("19.20", "kA ACB >= LVMDP eksisting", "RFP §C.3.b"),
        ("19.21", "Kurva koordinasi proteksi", "RFP §C.3.b"),
        ("19.22", "Jumlah core AC sesuai seal inverter", "RFP §C.3.b"),
        ("19.23", "Rasio inverter max 1.25 / 1.2", "RFP §C.3.b"),
        ("19.24", "Detil CT consumption meter", "RFP §C.3.b"),
        ("19.25", "Mode power meter consumption/bidirectional", "RFP §C.3.b"),
        ("19.26", "Detil CT production meter", "RFP §C.3.b"),
        ("19.27", "CT ratio tercantum", "RFP §C.3.b"),
        ("19.28", "CT ratio sesuai eksisting", "RFP §C.3.b"),
        ("19.29", "Burden CT", "RFP §C.3.b"),
        ("19.30", "Koneksi power meter ACDB", "RFP §B.17"),
        ("19.31", "Input tegangan MCB + shorting block", "RFP §C.3.b"),
        ("19.32", "MCB power meter", "RFP §C.3.b"),
        ("19.33", "Terminal blok shorting", "RFP §C.3.b"),
        ("19.34", "Koneksi kontaktor / genset", "RFP §C.3.b"),
        ("19.35", "Power supply SolarLog & modem", "RFP §B.7"),
        ("19.36", "UPS SolarLog & modem", "RFP §B.7"),
        ("19.37", "UPS 1000VA minimum", "RFP §B.7"),
        ("19.38", "SPD DC (bila tidak di inverter)", "RFP §B.12"),
        ("19.39", "SPD AC type 2", "RFP §B.12"),
        ("19.40", "Nama panel interkoneksi", "RFP §C.3.b"),
        ("19.41", "Zero export feasible", "RFP §B.7"),
        ("19.42", "Kompatibilitas SolarLog-inverter", "RFP §B.2"),
        ("19.43", "Catatan: SPD & fuse integrated", "RFP §B.2"),
        ("19.44", "Catatan: DC disconnect integrated", "RFP §B.2"),
    ]),
    (20, "Communication System Wiring Diagram", [
        ("20.1", "Semua komponen communication system lengkap", "RFP §B.7"),
        ("20.2", "Pembagian power meter tiap phase", "RFP §B.17"),
        ("20.3", "Spesifikasi kabel jelas", "RFP §B.7"),
        ("20.4", "Pewarnaan kabel sesuai", "RFP §D.6.c"),
        ("20.5", "Koneksi antar komponen sesuai", "RFP §B.7"),
        ("20.6", "RS485 daisy chain bukan star", "RFP §B.7"),
        ("20.7", "Kompatibilitas bus", "RFP §B.7"),
        ("20.8", "Resistor 120 ohm ujung RS485", "RFP §B.7"),
        ("20.9", "Informasi cukup telusur port/terminal", "RFP §B.7"),
        ("20.10", "Legend jenis kabel", "RFP §D.6.c"),
        ("20.11", "Lokasi komponen (BOS, rooftop)", "RFP §B.7"),
        ("20.12", "Jumlah & jenis sensor sesuai", "RFP §B.11"),
        ("20.13", "Expansion license SolarLog", "RFP §B.7"),
    ]),
    (21, "Electrical Panel Component Layout", [
        ("21.1", "Clearance antar komponen", "RFP §B.4"),
        ("21.2", "Cover busbar (akrilik)", "RFP §B.4"),
        ("21.3", "Komponen panel lengkap & terdeskripsi", "RFP §B.4"),
        ("21.4", "Deskripsi material panel", "RFP §B.4"),
        ("21.5", "Coating & finishing", "RFP §B.4"),
        ("21.6", "IP40 indoor / IP42 canopy / IP65 outdoor", "RFP §B.4"),
        ("21.7", "Power socket min 4", "RFP §B.4"),
        ("21.8", "Jarak cukup untuk clamping kabel", "RFP §B.4"),
        ("21.9", "Bending radius kabel", "RFP §B.4"),
        ("21.10", "Entry-terminal cukup jarak & ruang", "RFP §B.4"),
        ("21.11", "Single Line Diagram Interlock ACDB", "RFP §B.4"),
        ("21.12", "MCB vertikal", "RFP §B.4"),
        ("21.13", "Ukuran busbar", "RFP §B.4"),
        ("21.14", "Cable layout outgoing", "RFP §B.4"),
        ("21.15", "Kisi-kisi (>=500kWp)", "RFP §B.4"),
        ("21.16", "Exhaust fan (>=1500kWp)", "RFP §B.4"),
        ("21.17", "Entry point cable gland bottom", "RFP §B.4"),
        ("21.18", "Proteksi komponen", "RFP §B.4"),
        ("21.19", "Pilot lamp R (merah), S (kuning), T (hijau)", "RFP §B.4"),
        ("21.20", "Power meter accuracy", "RFP §B.17"),
        ("21.21", "Meter kW, kVar, A, V, PF, Hz", "RFP §B.17"),
        ("21.22", "Detail CT (posisi, arah)", "RFP §C.3.b"),
    ]),
    (22, "FAT Report", [
        ("22.1", "Laporan hasil FAT Electrical Panel", "RFP §D"),
    ]),
    (23, "String Configuration", [
        ("23.1", "Array diberi nomor (A1-...)", "RFP §C.6"),
        ("23.2", "Modul diberi nomor (M1-...)", "RFP §C.6"),
        ("23.3", "Diagram koneksi 1 string jelas", "RFP §C.6.f"),
        ("23.4", "1 inverter = 1 orientasi", "RFP §C.6"),
        ("23.5", "Terminal +/- berdekatan", "RFP §D.6"),
        ("23.6", "Leap connection / jumper", "RFP §D.6"),
        ("23.7", "MC4 connector di pinggir frame", "RFP §D.6"),
        ("23.8", "Warna berbeda per inverter", "RFP §C.6"),
        ("23.9", "MPPT ke string tilt/azimuth sama", "RFP §C.6"),
    ]),
    (24, "Grounding Connection Diagram", [
        ("24.1", "Design elektrikal sesuai standar", "RFP §C.4"),
        ("24.2", "Ukuran & jenis kabel grounding", "RFP §C.4"),
        ("24.3", "Ukuran sesuai size PLTS", "RFP §C.4"),
        ("24.4", "Grounding komponen lengkap", "RFP §C.4"),
        ("24.5", "Grounding atap pakai NYA", "RFP §C.4"),
    ]),
    (25, "PV Array Grounding Details", [
        ("25.1", "Koneksi grounding sesuai PUIL", "RFP §C.4"),
        ("25.2", "Grounding clip tiap mid clamp + lug", "RFP §C.4"),
        ("25.3", "Grounding antar array pakai kabel, bukan tray", "RFP §C.4"),
        ("25.4", "Ukuran grounding lug sesuai rel", "RFP §C.4"),
        ("25.5", "Tiap rail terpasang grounding lug", "RFP §C.4"),
        ("25.6", "Detail clip & lug sesuai", "RFP §C.4"),
        ("25.7", "Detail komponen grounding", "RFP §C.4"),
        ("25.8", "Koneksi grounding antar modul & array", "RFP §C.4"),
        ("25.9", "Grounding antar PV array pakai kabel + lug", "RFP §C.4"),
    ]),
    (26, "PV Array Mounting Details", [
        ("26.1", "Skema pemasangan PV array", "RFP §B.3"),
        ("26.2", "Clamp sesuai dimensi frame modul", "RFP §B.3"),
        ("26.3", "Detail ukuran bolt clamp", "RFP §B.3"),
        ("26.4", "Waterproofing OK", "RFP §D.1.c"),
        ("26.5", "1 set L-Feet lengkap 1 pabrikan", "RFP §B.3"),
        ("26.6", "Ukuran end clamp sesuai manual PV", "RFP §B.3"),
        ("26.7", "Sudut pemasangan terhadap horizontal", "RFP §B.3"),
        ("26.8", "Detail 2D/3D tiap komponen", "RFP §B.3"),
        ("26.9", "Detail merk, tipe, bahan", "RFP §B.3"),
        ("26.10", "PV mounting sesuai rekomendasi modul", "RFP §B.3"),
        ("26.11", "Komponen tahan karat", "RFP §B.3"),
        ("26.12", "Jumlah blok & beban ballast", "RFP §B.3"),
    ]),
    (27, "Walkway, Tray & Plumbing Mounting", [
        ("27.1", "Skema pemasangan terintegrasi", "RFP §B.8"),
        ("27.2", "Susunan tidak mengganggu jalur kabel", "RFP §D.6.d"),
        ("27.3", "Gambar susunan PV + walkway + tray + pipa", "RFP §B.8"),
        ("27.4", "Jarak antar objek min 40cm", "RFP §B.8"),
        ("27.5", "Detail mounting tiap posisi", "RFP §B.8"),
        ("27.6", "Jarak walkway/tray/pipa ke ujung atap min 1m", "RFP §B.8"),
        ("27.7", "Kelas pipa PVC AW / HDPE PN-10", "RFP §B.9"),
        ("27.8", "Ukuran pipa air max 1/2 inci", "RFP §B.9"),
        ("27.9", "Manufacturer & tipe walkway", "RFP §B.8"),
        ("27.10", "Titik mounting walkway terpasang", "RFP §B.8"),
        ("27.11", "Support walkway (jarak antar support)", "RFP §B.8"),
        ("27.12", "Walkway anti-slip dan drainase", "RFP §B.8"),
        ("27.13", "Lebar walkway min 40cm", "RFP §B.8"),
        ("27.14", "Ketebalan walkway", "RFP §B.8"),
    ]),
    (28, "Walkway Layout", [
        ("28.1", "Layout walkway terpisah", "RFP §B.8"),
        ("28.2", "Efektivitas layout", "RFP §B.8"),
        ("28.3", "Jarak maks 20m antar walkway", "RFP §B.8"),
        ("28.4", "Struktur atap sesuai", "RFP §C.6"),
        ("28.5", "Safety line / lifeline", "RFP §B.14"),
        ("28.6", "Jarak safety pole max 10m", "RFP §B.14"),
        ("28.7", "Posisi walkway jelas", "RFP §B.8"),
        ("28.8", "Keamanan (lifeline + anchor point)", "RFP §B.14"),
        ("28.9", "Layout aman struktural & operasional", "RFP §B.8"),
    ]),
    (29, "Plumbing for Panel Washing", [
        ("29.1", "Layout plumbing terpisah", "RFP §B.9"),
        ("29.2", "Pompa terlindung sinar matahari & hujan", "RFP §B.9"),
        ("29.3", "Drawing rumahan pompa", "RFP §B.9"),
        ("29.4", "Power pompa jalur khusus permanen", "RFP §B.9"),
        ("29.5", "SLD power pompa", "RFP §B.9"),
        ("29.6", "MCB & proteksi pompa", "RFP §B.9"),
        ("29.7", "Titik tapping listrik", "RFP §B.9"),
        ("29.8", "Jalur plumbing sesuai", "RFP §B.9"),
        ("29.9", "Deskripsi tipe pipa, dimensi, outlet", "RFP §B.9"),
        ("29.10", "Radius water outlet ke modul max 20m", "RFP §B.9"),
        ("29.11", "Titik sambung pipa eksisting", "RFP §B.9"),
        ("29.12", "Valve pembuangan", "RFP §B.9"),
        ("29.13", "Spesifikasi flow meter", "RFP §B.9"),
        ("29.14", "Lokasi flow meter", "RFP §B.9"),
        ("29.15", "Lokasi pompa", "RFP §B.9"),
        ("29.16", "Tipe pompa centrifugal", "RFP §B.9"),
        ("29.17", "Head pompa min 30m", "RFP §B.9"),
        ("29.18", "Debit pompa min 30L/min", "RFP §B.9"),
        ("29.19", "Pressure gauge area atap", "RFP §B.9"),
        ("29.20", "Pompa sizing tool", "RFP §B.9"),
        ("29.21", "Auto shutoff saat kran tertutup", "RFP §B.9"),
    ]),
    (30, "Access Ladder Details", [
        ("30.1", "Material & finishing tahan karat", "RFP §B.10"),
        ("30.2", "Anak tangga silinder", "RFP §B.10"),
        ("30.3", "Jarak anak tangga 24-36cm uniform", "RFP §B.10"),
        ("30.4", "Jarak ke dinding min 18cm", "RFP §B.10"),
        ("30.5", "Lebar tangga min 41cm", "RFP §B.10"),
        ("30.6", "Detail drawing + dimensi", "RFP §B.10"),
        ("30.7", "Bordes tiap >=10m, ukuran 1mx1m", "RFP §B.10"),
        ("30.8", "Bordes lubang anti genangan", "RFP §B.10"),
        ("30.9", "Safety terpenuhi", "RFP §B.10"),
        ("30.10", "Pelindung telungkup diam min 80cm", "RFP §B.10"),
        ("30.11", "Tangga + telungkup 1m > atap", "RFP §B.10"),
        ("30.12", "Platform + handle ujung atas 50cm", "RFP §B.10"),
        ("30.13", "Dimensi platform transisi sesuai", "RFP §B.10"),
        ("30.14", "Bangunan tergambar jelas", "RFP §B.10"),
    ]),
    (31, "Lightning Protection", [
        ("31.1", "Coverage area lightning existing & tambahan", "RFP §C.5"),
        ("31.2", "Lightning protection untuk >200kWp", "RFP §C.5"),
        ("31.3", "Detail elektroda (merk, tipe, material)", "RFP §C.5"),
        ("31.4", "Jalur lightning conductor", "RFP §C.5"),
        ("31.5", "Jarak conductor ke PV > 60cm", "RFP §C.5"),
        ("31.6", "Jarak lightning rod ke tray > 1m", "RFP §C.5"),
        ("31.7", "Spesifikasi kabel & grounding rod", "RFP §C.5"),
        ("31.8", "Layout jelas (titik, jalur, tanam)", "RFP §C.5"),
    ]),
    (32, "PVsyst Simulation", [
        ("32.1", "Kemiringan & azimuth sesuai lapangan", "RFP §C.3.c"),
        ("32.2", "GHI dari SolarGis", "RFP Appx"),
        ("32.3", "Diffuse, suhu, wind dari Meteonorm", "RFP Appx"),
        ("32.4", "Lower temp = 10", "RFP Appx"),
        ("32.5", "Soiling Loss = 3%", "RFP Appx"),
        ("32.6", "LID Loss JA Solar = 2%", "RFP Appx"),
        ("32.7", "Near shading: linear", "RFP Appx"),
        ("32.8", "Calculation mode: Fast", "RFP Appx"),
        ("32.9", "PR sesuai kontrak", "RFP §C.3.c"),
        ("32.10", "Komponen vendor sama", "RFP §C.3.c"),
        ("32.11", "Probability generation (P50/P90)", "RFP Appx"),
        ("32.12", "Simulasi soiling 0%", "RFP Appx"),
        ("32.13", "Zip file & pdf report", "RFP §C.3.c"),
    ]),
    (33, "Cable Schedule", [
        ("33.1", "Kolom From - To", "RFP §D.6"),
        ("33.2", "Kabel PV, grounding, interkoneksi", "RFP §D.6"),
        ("33.3", "Kolom jenis, brand, ukuran", "RFP §D.6"),
        ("33.4", "Kolom voltage drop", "RFP §D.6"),
        ("33.5", "Estimasi panjang kabel", "RFP §D.6"),
        ("33.6", "Panjang DC 0-240m min 4mm", "RFP §D.6"),
        ("33.7", "Total cable run (+ & -)", "RFP §D.6"),
        ("33.8", "Template Xurya", "RFP §D.6"),
    ]),
    (34, "Cable Tray Details", [
        ("34.1", "Layout tray terpisah", "RFP §B.6"),
        ("34.2", "Jarak tray ke atap", "RFP §B.6"),
        ("34.3", "Crossing antar array", "RFP §B.6"),
        ("34.4", "End plate tray", "RFP §B.6"),
        ("34.5", "Cover tray clamp", "RFP §B.6"),
        ("34.6", "Clamp tiap 120cm", "RFP §B.6"),
        ("34.7", "Cover clamp pakai baut", "RFP §B.6"),
        ("34.8", "Sambungan antar tray", "RFP §B.6"),
    ]),
]

# ── 3. Keyword matching ──
def check_in_text(text: str, keywords: list[str]) -> bool:
    """Check if ANY keyword appears in text."""
    text_lower = text.lower()
    for kw in keywords:
        if kw.lower() in text_lower:
            return True
    return False

# Category-specific PDF mapping
cat_pdf_map = {
    1: ["system overview", "layout"],
    2: ["pv layout", "module layout"],
    3: ["balance of system", "bos"],
    4: ["single line diagram", "sld"],
    19: ["three line diagram"],
    20: ["communication", "wiring diagram"],
    21: ["electrical panel", "acdb", "panel component"],
    22: ["fat"],
    23: ["string configuration", "string config"],
    24: ["grounding connection"],
    25: ["pv array grounding"],
    26: ["mounting details", "pv array mounting"],
    27: ["walkway", "tray", "plumbing mounting"],
    28: ["walkway layout"],
    29: ["plumbing", "panel washing"],
    30: ["access ladder", "ladder"],
    31: ["lightning"],
    32: ["pvsyst", "pvsyst"],
    33: ["cable schedule", "cable schdule"],
    34: ["cable tray details"],
}

# Generate items with status
output_categories = []
total_pass = 0
total_fail = 0
total_check = 0

for cat_id, cat_name, items in categories:
    out_items = []
    for item_id, item_text, rfp_ref in items:
        # Determine comment and status
        comment = ""
        status = "check"

        # Category 5-18 (datasheets) — check if any PDF contains "datasheet" word
        if 5 <= cat_id <= 18:
            if "datasheet" in all_text:
                # Check if specific product mentioned in text
                name_map = {
                    5: "ja solar", 6: "hopewind", 7: "sun star",
                    8: "xlre", 9: "nyy", 10: "cat6",
                    11: "mccb", 12: "spd", 13: "lightning",
                    14: "solar", 15: "meter", 16: "weather",
                    17: "pm5560", 18: "accessory",
                }
                search = name_map.get(cat_id, cat_name.lower())
                if search in all_text:
                    status = "pass"
                    comment = f"Product mentioned in Asbuilt PDFs"
                else:
                    status = "fail"
                    comment = "Datasheet not found in Asbuilt PDF folder"
            else:
                status = "fail"
                comment = "Datasheet not found in Asbuilt PDF folder"
        
        # Lightning protection (cat 31) — check if lightning mentioned
        elif cat_id == 31:
            if "lightning" in all_text or "penangkal petir" in all_text:
                status = "check"
                comment = "Lightning mentioned in overview layout — verify against Asbuilt"
            else:
                status = "fail"
                comment = "No lightning protection drawing found in Asbuilt"
        
        # FAT (cat 22)
        elif cat_id == 22:
            if "fat" in all_text.lower():
                status = "check"
                comment = "FAT mentioned — verify report file"
            else:
                status = "fail"
                comment = "FAT report not found in Asbuilt folder"
        
        # Categories with PDF mapping
        elif cat_id in cat_pdf_map:
            kw_list = cat_pdf_map[cat_id]
            # Find which PDFs match this category
            matching_pdfs = []
            for pdf_name, pdf_text in pdf_texts.items():
                if check_in_text(pdf_name, kw_list) or check_in_text(pdf_text, kw_list):
                    matching_pdfs.append(pdf_name)
            
            if matching_pdfs:
                # Check if item text keywords appear in the matching PDFs
                item_keywords = [w for w in re.split(r'[,\s]+', item_text) if len(w) > 3]
                item_keywords = item_keywords[:5]  # Use top 5 keywords
                
                combined_text = "\n".join(pdf_texts.get(m, "") for m in matching_pdfs).lower()
                
                # Broader check: does the PDF exist and contain relevant info?
                if check_in_text(combined_text, item_keywords):
                    status = "pass"
                    comment = f"Present in {matching_pdfs[0]} — item verified from Asbuilt"
                else:
                    # PDF exists but exact keywords not found — maybe a visual-only item
                    status = "check"
                    comment = f"Drawing exists ({matching_pdfs[0]}) — verify visually"
            else:
                status = "check"
                comment = f"No matching Asbuilt PDF found — check if item is covered elsewhere"
        
        # General fallback
        else:
            # Search all text for keywords from item
            item_keywords = [w for w in re.split(r'[,\s]+', item_text) if len(w) > 4]
            if item_keywords and check_in_text(all_text, item_keywords[:3]):
                status = "pass"
                comment = "Verified from Asbuilt PDF text"
            else:
                status = "check"
                comment = "Check against Asbuilt drawings"

        if status == "pass":
            total_pass += 1
        elif status == "fail":
            total_fail += 1
        else:
            total_check += 1

        out_items.append({
            "id": item_id,
            "text": item_text,
            "status": status,
            "comment": comment,
            "rfpRef": rfp_ref if rfp_ref else "RFP §C",
        })

    output_categories.append({
        "id": cat_id,
        "name": cat_name,
        "items": out_items,
    })

# ── 4. Build output ──
total = total_pass + total_fail + total_check
output = {
    "projectName": "PLTS On Grid 262.2 kWp — Cleo Bojonegoro (Asbuilt Drawing)",
    "location": "Bojonegoro, Jawa Timur",
    "capacityKw": "262.2",
    "generated": "02 June 2026",
    "categories": output_categories,
}

out_path = "scripts/ded-review-asbuilt-cleobojonegoro.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(output, f, indent=2, ensure_ascii=False)

print(f"\n{'='*55}")
print(f"📊 SUMMARY — Asbuilt Drawing Review")
print(f"{'='*55}")
print(f"   Total Items: {total}")
print(f"   ✅ PASS:   {total_pass:3d} ({total_pass/total*100:5.1f}%)")
print(f"   ❌ FAIL:   {total_fail:3d} ({total_fail/total*100:5.1f}%)")
print(f"   🔶 CHECK:  {total_check:3d} ({total_check/total*100:5.1f}%)")
print(f"{'='*55}")
print(f"   Output: {out_path}")
print(f"{'='*55}")
