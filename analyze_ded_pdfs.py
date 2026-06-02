#!/usr/bin/env python3
"""
DED PDF Analyzer — Auto-review DED drawings against Xurya QC Checklist.

Usage:
    python analyze_ded_pdfs.py <folder_with_ded_pdfs>
    python analyze_ded_pdfs.py <folder_with_ded_pdfs> --rfp <path_to_rfp.pdf>
    python analyze_ded_pdfs.py <folder_with_ded_pdfs> --output <custom_output.json>

What it does:
    1. Scans folder for all PDF files (recursive)
    2. Extracts text from every PDF using pdfplumber
    3. For each of the 406 Q(C) checklist items, searches keywords in the extracted text
    4. Assigns PASS if keyword(s) found, FAIL if not found, CHECK if ambiguous
    5. Outputs analysis.json with project summary + per-item results

The output JSON can be directly pasted into data_review_data.ts to update the checklist.
"""

import sys
import os
import re
import json
from pathlib import Path

try:
    import pdfplumber
except ImportError:
    print("ERROR: pdfplumber not installed. Run: pip install pdfplumber")
    sys.exit(1)

# =========================================================================
# CHECKLIST DEFINITION (same as dedReviewData.ts, mirrored here)
# Format: (category_id, category_name, item_text, search_terms, fail_terms, rfp_ref)
# search_terms: list of (keyword, weight) — item PASSES if cum weight >= threshold
# fail_terms: list of negative keywords — if any found, force FAIL
# =========================================================================

CHECKLIST = [
    # ---- 01. System Layout Overview ----
    (1, 'System Layout Overview', 'Gambaran keseluruhan sistem',
     [('overview layout', 3), ('site plan', 2), ('layout overview', 3), ('tata letak', 1)], []),
    (1, 'System Layout Overview', 'Overlay Google Maps',
     [('google maps', 3), ('overlay', 2), ('satellite', 1), ('peta', 1)], []),
    (1, 'System Layout Overview', 'Info modul, jumlah, kWp DC, kVA inverter',
     [('kwp', 2), ('modul', 1), ('inverter', 1), ('daya', 1), ('kapasitas', 1)], []),
    (1, 'System Layout Overview', 'Lokasi modul',
     [('array', 2), ('modul', 1), ('lokasi', 1)], []),
    (1, 'System Layout Overview', 'Azimuth dan tilt',
     [('azimuth', 3), ('tilt', 3), ('orientasi', 2), ('derajat', 1), (r'\d+[°]', 1)], []),
    (1, 'System Layout Overview', 'Lokasi weather sensor',
     [('weather station', 3), ('sensor', 2), ('weather', 2), ('ws-', 1)], []),
    (1, 'System Layout Overview', 'Weather sensor di titik tertinggi',
     [('weather station', 2), ('rooftop', 2), ('atap', 1)], []),
    (1, 'System Layout Overview', 'Jumlah dan tipe SolarLog',
     [('solar log', 3), ('solarlog', 3), ('monitoring', 1)], []),
    (1, 'System Layout Overview', 'Lokasi BOS',
     [('bos', 2), ('balance of system', 3), ('acdb', 1), ('inverter', 1)], []),
    (1, 'System Layout Overview', 'Lokasi interkoneksi',
     [('interconnection', 3), ('interkoneksi', 3), ('lvm', 2), ('mvdp', 2)], []),
    (1, 'System Layout Overview', 'Jalur kabel PV',
     [('dc tray', 3), ('kabel dc', 2), ('pv cable', 2), ('tray', 1)], []),
    (1, 'System Layout Overview', 'Jalur kabel AC',
     [('ac tray', 3), ('kabel ac', 2), ('ac cable', 2)], []),
    (1, 'System Layout Overview', 'Jalur air',
     [('water pipe', 3), ('pipa', 2), ('plumbing', 2), ('air', 1)], []),
    (1, 'System Layout Overview', 'Lokasi tangga akses',
     [('access ladder', 3), ('tangga', 2), ('ladder', 2), ('akses', 1)], []),
    (1, 'System Layout Overview', 'Jalur walkway',
     [('walkway', 3), ('jalan', 1), ('akses', 1)], []),
    (1, 'System Layout Overview', 'Lokasi penangkal petir',
     [('lightning', 3), ('petir', 3), ('arrester', 2)], []),
    (1, 'System Layout Overview', 'Informasi jalur kabel',
     [('existing tray', 2), ('tray', 1), ('kabel', 1)], []),
    (1, 'System Layout Overview', 'Legend deskripsi jelas',
     [('legend', 2), ('keterangan', 1)], []),
    (1, 'System Layout Overview', 'Layout jelas & relevan',
     [('layout', 1)], []),
    (1, 'System Layout Overview', 'Dimensi kontras background',
     [('dimensi', 1), ('ukuran', 1), ('mm', 1)], []),

    # ---- 02. PV Module Layout ----
    (2, 'PV Module Layout', 'Layout modul tergambar jelas',
     [('pv layout', 3), ('modul layout', 3), ('panel layout', 2)], []),
    (2, 'PV Module Layout', 'Tata letak sesuai kesepakatan',
     [('array', 2), ('layout', 1)], []),
    (2, 'PV Module Layout', 'Array diberi nomor',
     [('a0', 2), (r'a\d{2}', 2)], []),
    (2, 'PV Module Layout', 'Azimuth & tilt jelas',
     [('azimuth', 3), ('tilt', 3), ('orientasi', 2)], []),
    (2, 'PV Module Layout', 'Objek shading digambar + tinggi',
     [('shading', 3), ('shadow', 3), ('naungan', 2)], []),
    (2, 'PV Module Layout', 'Shading area setinggi objek',
     [('shading area', 3), ('shadow', 2), ('height', 1)], []),
    (2, 'PV Module Layout', 'Lokasi weather sensor',
     [('weather station', 3), ('sensor', 2)], []),
    (2, 'PV Module Layout', 'Weather sensor titik tertinggi',
     [('weather station', 2), ('rooftop', 2)], []),
    (2, 'PV Module Layout', 'Jalur kabel tray area modul',
     [('tray', 2), ('kabel', 1)], []),
    (2, 'PV Module Layout', 'Jalur tray modul ke BOS',
     [('tray', 2), ('bos', 1)], []),
    (2, 'PV Module Layout', 'Detail ukuran tray',
     [('tray', 2), ('mm', 1), (r'\d+x\d+', 1)], []),
    (2, 'PV Module Layout', 'Legend jelas & mudah dibaca',
     [('legend', 2)], []),
    (2, 'PV Module Layout', 'Penunjuk arah utara',
     [('utara', 2), ('north', 2), (r'\bn\b', 1)], []),
    (2, 'PV Module Layout', 'Informasi modul, jumlah, kWp, kVA',
     [('kwp', 2), ('modul', 1), ('inverter', 1)], []),
    (2, 'PV Module Layout', 'Posisi tangga akses',
     [('access ladder', 3), ('tangga', 2)], []),
    (2, 'PV Module Layout', 'Jarak aman PV array',
     [('jarak', 1), ('distance', 1)], []),
    (2, 'PV Module Layout', 'Modul di posisi paling sedikit shading',
     [('shading', 2), ('shadow', 2)], []),
    (2, 'PV Module Layout', 'Jarak 1.2m tiap 46m antar array',
     [('walkway', 2), ('jarak', 1), ('lifeline', 2)], []),
    (2, 'PV Module Layout', 'Jarak min antar array, skylight, pinggir',
     [('jarak', 1), ('mm', 1), (r'\d+mm', 1)], []),
    (2, 'PV Module Layout', 'Posisi gording atap',
     [('gording', 3), ('rafter', 3), ('purlin', 3)], []),
    (2, 'PV Module Layout', 'Fill ratio <40%',
     [('fill ratio', 3), ('40%', 2), (r'\d+\.?\d*%', 1)], []),
    (2, 'PV Module Layout', 'Area aman potensi kecelakaan',
     [('shading analysis', 2), ('bos', 1)], []),
    (2, 'PV Module Layout', 'Cable tray di posisi aman',
     [('tray', 2), ('bridge', 1)], []),
    (2, 'PV Module Layout', 'Transisi tray atap ke BOS',
     [('tray', 2), ('bos', 1)], []),

    # ---- 03. Balance of System ----
    (3, 'Balance of System Layout', 'Tata letak komponen BOS',
     [('bos layout', 3), ('balance of system', 3), ('inverter', 1), ('acdb', 1)], []),
    (3, 'Balance of System Layout', 'Tampak atas dan depan BOS',
     [('top view', 2), ('front view', 2), ('tampak', 2)], []),
    (3, 'Balance of System Layout', 'Posisi APAR',
     [('apar', 3), ('fire', 2), ('extinguisher', 2)], []),
    (3, 'Balance of System Layout', 'Posisi ACDB',
     [('acdb', 3), ('panel', 1)], []),
    (3, 'Balance of System Layout', 'Posisi inverter',
     [('inverter', 2), ('i1', 1), ('i2', 1), ('i3', 1)], []),
    (3, 'Balance of System Layout', 'DC combiner',
     [('dc combiner', 3), ('combiner', 2)], []),
    (3, 'Balance of System Layout', 'Posisi SolarLog',
     [('solar log', 3), ('solarlog', 3), ('monitoring panel', 2)], []),
    (3, 'Balance of System Layout', 'Posisi Modem',
     [('modem', 3), ('router', 2)], []),
    (3, 'Balance of System Layout', 'Objek eksisting',
     [('existing', 2)], []),
    (3, 'Balance of System Layout', 'Inverter numbering I1-I2-I3',
     [('i1', 2), ('i2', 2), ('i3', 2)], []),
    (3, 'Balance of System Layout', 'Penomoran kontinyu',
     [('i1', 1), ('i2', 1), ('i3', 1)], []),
    (3, 'Balance of System Layout', 'ACDB dan panel numbering',
     [('acdb', 2), ('panel', 1)], []),
    (3, 'Balance of System Layout', 'Detail mounting inverter',
     [('mounting', 2), ('inverter', 1), ('hsnv', 2)], []),
    (3, 'Balance of System Layout', 'Material & finishing mounting',
     [('hdg', 2), ('steel', 1), ('unp', 2), ('finishing', 1)], []),
    (3, 'Balance of System Layout', 'Detail support rak inverter',
     [('unp', 2), ('support', 1), ('rak', 1)], []),
    (3, 'Balance of System Layout', 'Jalur tray DC di BOS',
     [('dc tray', 3), ('tray dc', 3)], []),
    (3, 'Balance of System Layout', 'Jalur tray AC di BOS',
     [('ac tray', 3), ('tray ac', 3)], []),
    (3, 'Balance of System Layout', 'Jalur kabel BOS ke interkoneksi',
     [('acdb', 1), ('lvm', 1), ('interconnection', 2)], []),
    (3, 'Balance of System Layout', 'Bending radius kabel',
     [('bending', 3), ('radius', 2)], []),
    (3, 'Balance of System Layout', 'Ukuran tray tiap bagian',
     [('tray', 1), (r'\d+x\d+', 1)], []),
    (3, 'Balance of System Layout', 'Conduit non metal',
     [('conduit', 3), ('flexible', 2)], []),
    (3, 'Balance of System Layout', 'Legend jelas',
     [('legend', 2)], []),
    (3, 'Balance of System Layout', 'Penunjuk arah utara',
     [('utara', 2), ('north', 2), (r'\bn\b', 1)], []),
    (3, 'Balance of System Layout', 'Kanopi ACDB outdoor',
     [('canopy', 3), ('kanopi', 3), ('spandex', 2)], []),
    (3, 'Balance of System Layout', 'Pagar BOS outdoor',
     [('brc', 3), ('fence', 2), ('pagar', 2)], []),
    (3, 'Balance of System Layout', 'Pelindung inverter dari sinar 9-3',
     [('shading analysis', 3), ('bos shading', 3)], []),
    (3, 'Balance of System Layout', 'Talang air',
     [('talang', 3), (' gutter', 2), ('drain', 2)], []),
    (3, 'Balance of System Layout', 'Clearance inverter sesuai manual',
     [('clearance', 3), ('hsnv', 1)], []),
    (3, 'Balance of System Layout', 'Support rak inverter kokoh',
     [('unp', 2), ('ballast', 2)], []),
    (3, 'Balance of System Layout', 'Akses rak >1 tingkat',
     [('rak', 2), ('tingkat', 2)], []),
    (3, 'Balance of System Layout', 'Area BOS aman dari bahaya',
     [('shading analysis', 2), ('bos', 1)], []),
    (3, 'Balance of System Layout', 'Fill ratio <40%',
     [('fill ratio', 3), (r'\d+\.?\d*%', 1)], []),
    (3, 'Balance of System Layout', 'Jarak tray ke inverter max 100cm',
     [('jarak', 1), ('tray', 1)], []),
    (3, 'Balance of System Layout', 'Pagar BRC min 150cm',
     [('brc', 2), (r'\d+mm', 1)], []),
    (3, 'Balance of System Layout', 'Pintu pagar min 100cm',
     [ ('pintu', 2), ('gate', 2)], []),
    (3, 'Balance of System Layout', 'Tiang pagar min 1.5 inci',
     [('tiang', 2), ('brc', 2), ('1.5', 1)], []),

    # ---- 04. Single Line Diagram ----
    (4, 'Single Line Diagram', 'Koneksi elektrikal sesuai SLD',
     [('sld', 3), ('single line', 3), ('diagram', 1)], []),
    (4, 'Single Line Diagram', 'Catatan perhitungan kabel',
     [('ac calculation', 3), ('perhitungan kabel', 3), ('cable calc', 2)], []),
    (4, 'Single Line Diagram', 'Grounding inverter ke bodi',
     [('grounding', 2), ('bodi', 2), ('body', 1)], []),
    (4, 'Single Line Diagram', 'Data telusur string/MPPT',
     [('mppt', 3), ('string', 2), ('s01', 1), ('s1', 1)], []),
    (4, 'Single Line Diagram', 'String numbering Ixx-Syy',
     [(r'i\d+-s\d+', 3)], []),
    (4, 'Single Line Diagram', 'Penomoran diulang per inverter',
     [(r'i0[12]-s\d+', 3)], []),
    (4, 'Single Line Diagram', 'Semua MPPT terpakai',
     [('mppt', 3), ('input', 1)], []),
    (4, 'Single Line Diagram', 'Seleksi MPPT sesuai rekomendasi',
     [('mppt', 2), ('input a', 1), ('input b', 1)], []),
    (4, 'Single Line Diagram', 'DC disconnect, SPD, fuse',
     [('dc disconnect', 3), ('spd', 2), ('fuse', 2)], []),
    (4, 'Single Line Diagram', 'Max 2 string per MPPT',
     [('string', 2), ('mppt', 2)], []),
    (4, 'Single Line Diagram', 'Selisih modul max 2 dalam 1 inverter',
     [('modul', 1), ('string', 1)], []),
    (4, 'Single Line Diagram', 'Jumlah modul & kapasitas',
     [('modul', 1), ('kwp', 2)], []),
    (4, 'Single Line Diagram', 'Jumlah modul per string sesuai',
     [('modul', 1), ('string', 1)], []),
    (4, 'Single Line Diagram', 'Jumlah string sesuai',
     [('string', 2), (r'\d+ strings?', 2)], []),
    (4, 'Single Line Diagram', 'Jenis & rating modul sesuai',
     [('ja solar', 2), ('jinko', 2), ('trina', 2), ('longi', 2), ('watt', 1), ('wp', 1)], []),
    (4, 'Single Line Diagram', 'Jenis & rating inverter sesuai',
     [('hopewind', 2), ('huawei', 2), ('sungrow', 2), ('hsnv', 2), ('inverter', 1)], []),
    (4, 'Single Line Diagram', 'Jenis & rating kabel DC & AC',
     [('nyy', 2), ('xlre', 2), ('mm2', 1)], []),
    (4, 'Single Line Diagram', 'Proteksi peralatan sesuai standar',
     [('mccb', 2), ('mcb', 2), ('ka', 1)], []),
    (4, 'Single Line Diagram', 'Rating arus kabel',
     [('cable schedule', 2), ('arus', 1)], []),
    (4, 'Single Line Diagram', 'kA ACB >= LVMDP eksisting',
     [('ka', 2), ('acb', 2), (r'\d+ka', 2)], []),
    (4, 'Single Line Diagram', 'Kurva koordinasi proteksi',
     [('time current curve', 3), ('kurva', 2), ('koordinasi', 2), ('tcc', 2)], []),
    (4, 'Single Line Diagram', 'Jumlah core AC sesuai seal inverter',
     [('nyy', 2), ('4c', 2), (r'\d+c', 1)], []),
    (4, 'Single Line Diagram', 'Rasio inverter DC/AC',
     [('rasio', 2), ('ratio', 2), ('1.1', 1), ('1.2', 1)], []),
    (4, 'Single Line Diagram', 'Detail CT consumption meter',
     [('ct', 2), ('consumption', 2), ('meter', 1)], []),
    (4, 'Single Line Diagram', 'Mode power meter',
     [('bidirectional', 2), ('consumption', 1), ('production', 1)], []),
    (4, 'Single Line Diagram', 'Detail CT production meter',
     [('ct', 2), ('production', 2)], []),
    (4, 'Single Line Diagram', 'CT ratio tercantum',
     [(r'\d+/5a', 3), ('ct ratio', 2)], []),
    (4, 'Single Line Diagram', 'CT ratio sesuai eksisting',
     [(r'\d+/5a', 2), ('existing', 1)], []),
    (4, 'Single Line Diagram', 'Burden CT dihitung',
     [('class 0', 2), ('metsect', 2)], []),
    (4, 'Single Line Diagram', 'Koneksi power meter ACDB',
     [('pm', 2), ('power meter', 2), ('acdb', 1)], []),
    (4, 'Single Line Diagram', 'Input tegangan MCB + shorting block',
     [('mcb', 2), ('terminal block', 2)], []),
    (4, 'Single Line Diagram', 'MCB pengaman power meter',
     [('mcb', 2), ('power meter', 1)], []),
    (4, 'Single Line Diagram', 'Terminal blok shorting',
     [('terminal block', 3), ('short circuit', 2)], []),
    (4, 'Single Line Diagram', 'Koneksi kontaktor & genset',
     [('genset', 3), ('kontaktor', 3)], []),
    (4, 'Single Line Diagram', 'Power supply SolarLog',
     [('monitoring panel', 2), ('solar log', 2)], []),
    (4, 'Single Line Diagram', 'UPS SolarLog & modem',
     [('ups', 3), ('back-ups', 3)], []),
    (4, 'Single Line Diagram', 'UPS 1000VA minimum',
     [('ups', 2), ('1000va', 3)], []),
    (4, 'Single Line Diagram', 'SPD DC (bila tidak di inverter)',
     [('spd', 2)], []),
    (4, 'Single Line Diagram', 'SPD AC type 2 di ACDB',
     [('spd', 2), ('type 2', 2)], []),
    (4, 'Single Line Diagram', 'Nama panel interkoneksi jelas',
     [('lvm', 2), ('panel', 1)], []),
    (4, 'Single Line Diagram', 'Zero export feasible',
     [('zero export', 3), ('export', 1)], []),
    (4, 'Single Line Diagram', 'Kompatibilitas SolarLog-inverter',
     [('solar log', 2), ('inverter', 1)], []),
    (4, 'Single Line Diagram', 'Catatan: SPD & fuse integrated',
     [('note 1', 2), ('integrated', 2)], []),
    (4, 'Single Line Diagram', 'Catatan: DC disconnect integrated',
     [('note 1', 2), ('dc disconnect', 2)], []),

    # ---- 05-18. Datasheet categories ----
    (5, 'PV Module Datasheet', 'Datasheet PV Module',
     [('datasheet', 3), ('module', 1), ('solar', 1), ('stc', 2), ('noct', 2),
      ('voc', 2), ('isc', 2), ('vmp', 2), ('imp', 2), ('pmp', 2)], []),
    (6, 'Inverter Datasheet', 'Datasheet Inverter',
     [('datasheet', 3), ('inverter', 1), ('hsnv', 2), ('efficiency', 2),
      ('mppt', 1), ('max pv', 2)], []),
    (7, 'PV Mounting Datasheet', 'Datasheet PV Mounting',
     [('datasheet', 3), ('mounting', 2), ('sun star', 2), ('l-feet', 2)], []),
    (8, 'DC Cables Datasheet', 'Datasheet DC Cables',
     [('datasheet', 3), ('xlre', 2), ('solar cable', 2)], []),
    (9, 'AC Cables Datasheet', 'Datasheet AC Cables',
     [('datasheet', 3), ('nyy', 2), ('nycwy', 2), ('ac cable', 2)], []),
    (10, 'Communication Cables Datasheet', 'Datasheet Communication Cables',
     [('datasheet', 3), ('cat6', 2), ('rs485', 2), ('communication', 1)], []),
    (11, 'Overcurrent Protection Datasheet', 'Datasheet Overcurrent Protection',
     [('datasheet', 3), ('mccb', 2), ('mcb', 2), ('schneider', 2)], []),
    (12, 'SPD Datasheet', 'Datasheet SPD',
     [('datasheet', 3), ('spd', 2), ('surge', 2), ('protective device', 2)], []),
    (13, 'Lightning Protection Datasheet', 'Datasheet Lightning Protection',
     [('datasheet', 3), ('lightning', 2), ('arrester', 2)], []),
    (14, 'Monitoring System Datasheet', 'Datasheet Monitoring',
     [('datasheet', 3), ('solar log', 2), ('monitoring', 2)], []),
    (15, 'Consumption Meters Datasheet', 'Datasheet Meters',
     [('datasheet', 3), ('meter', 2), ('pro380', 2), ('pm5560', 2)], []),
    (16, 'Weather Station Datasheet', 'Datasheet Weather Station',
     [('datasheet', 3), ('weather station', 2), ('sensor', 1)], []),
    (17, 'Power Meter Digital Datasheet', 'Datasheet Power Meter',
     [('datasheet', 3), ('pm5560', 2), ('power meter', 2)], []),
    (18, 'Other Equipment Datasheet', 'Datasheet Lainnya',
     [('datasheet', 3), ('catalogue', 3), ('brochure', 3), ('spesifikasi', 2)], []),

    # ---- 19. Three Line Diagram ----
    (19, 'Three Line Diagram', 'Koneksi elektrikal Three Line',
     [('three line', 3), ('diagram', 1)], []),
    (19, 'Three Line Diagram', 'Catatan perhitungan kabel',
     [('ac calculation', 3), ('perhitungan', 2)], []),
    (19, 'Three Line Diagram', 'Grounding inverter ke bodi',
     [('grounding', 2), ('bodi', 2)], []),
    (19, 'Three Line Diagram', 'Data telusur inverter string/MPPT',
     [('mppt', 3), ('string', 2)], []),
    (19, 'Three Line Diagram', 'String numbering Ixx-Syy',
     [(r'i\d+-s\d+', 3)], []),
    (19, 'Three Line Diagram', 'Penomoran diulang per inverter',
     [(r'i0[12]-s\d+', 3)], []),
    (19, 'Three Line Diagram', 'Semua MPPT terpakai',
     [('mppt', 3), ('input', 1)], []),
    (19, 'Three Line Diagram', 'Seleksi MPPT sesuai manual inverter',
     [('mppt', 2), ('input a', 1)], []),
    (19, 'Three Line Diagram', 'DC disconnect, SPD, fuse',
     [('dc disconnect', 3), ('spd', 2)], []),
    (19, 'Three Line Diagram', 'Max 2 string per MPPT',
     [('string', 2), ('mppt', 2)], []),
    (19, 'Three Line Diagram', 'Selisih modul max 2',
     [('modul', 1), ('string', 1)], []),
    (19, 'Three Line Diagram', 'Jumlah modul & kapasitas',
     [('modul', 1), ('kwp', 2)], []),
    (19, 'Three Line Diagram', 'Jumlah modul per string sesuai',
     [('modul', 1), ('string', 1)], []),
    (19, 'Three Line Diagram', 'Jumlah string sesuai',
     [('string', 2)], []),
    (19, 'Three Line Diagram', 'Jenis & rating modul',
     [('ja solar', 2), ('jinko', 2), ('watt', 1)], []),
    (19, 'Three Line Diagram', 'Jenis & rating inverter',
     [('hopewind', 2), ('hsnv', 2), ('inverter', 1)], []),
    (19, 'Three Line Diagram', 'Jenis & rating kabel DC & AC',
     [('nyy', 2), ('xlre', 2), ('mm2', 1)], []),
    (19, 'Three Line Diagram', 'Proteksi sesuai standar',
     [('mccb', 2), ('mcb', 2)], []),
    (19, 'Three Line Diagram', 'Rating arus kabel',
     [('cable schedule', 2)], []),
    (19, 'Three Line Diagram', 'kA ACB >= LVMDP eksisting',
     [('ka', 2), (r'\d+ka', 2)], []),
    (19, 'Three Line Diagram', 'Kurva koordinasi proteksi',
     [('time current curve', 3), ('tcc', 2)], []),
    (19, 'Three Line Diagram', 'Jumlah core AC sesuai seal',
     [('nyy', 2), ('4c', 2)], []),
    (19, 'Three Line Diagram', 'Rasio inverter DC/AC',
     [('rasio', 2), ('ratio', 2)], []),
    (19, 'Three Line Diagram', 'Detail CT consumption',
     [('ct', 2), ('consumption', 2)], []),
    (19, 'Three Line Diagram', 'Mode power meter',
     [('bidirectional', 2)], []),
    (19, 'Three Line Diagram', 'Detail CT production',
     [('ct', 2), ('production', 2)], []),
    (19, 'Three Line Diagram', 'CT ratio tercantum',
     [(r'\d+/5a', 3)], []),
    (19, 'Three Line Diagram', 'CT ratio sesuai eksisting',
     [(r'\d+/5a', 2)], []),
    (19, 'Three Line Diagram', 'Burden CT',
     [('class 0', 2)], []),
    (19, 'Three Line Diagram', 'Koneksi power meter ACDB',
     [('pm', 2), ('acdb', 1)], []),
    (19, 'Three Line Diagram', 'Input tegangan MCB + shorting',
     [('mcb', 2), ('terminal block', 2)], []),
    (19, 'Three Line Diagram', 'MCB power meter',
     [('mcb', 2)], []),
    (19, 'Three Line Diagram', 'Terminal blok shorting',
     [('terminal block', 3)], []),
    (19, 'Three Line Diagram', 'Koneksi kontaktor/genset',
     [('genset', 3)], []),
    (19, 'Three Line Diagram', 'Power supply SolarLog',
     [('monitoring panel', 2)], []),
    (19, 'Three Line Diagram', 'UPS SolarLog & modem',
     [('ups', 3)], []),
    (19, 'Three Line Diagram', 'UPS 1000VA minimum',
     [('1000va', 3)], []),
    (19, 'Three Line Diagram', 'SPD DC',
     [('spd', 2)], []),
    (19, 'Three Line Diagram', 'SPD AC type 2',
     [('spd', 2), ('type 2', 2)], []),
    (19, 'Three Line Diagram', 'Nama panel interkoneksi',
     [('lvm', 2)], []),
    (19, 'Three Line Diagram', 'Zero export feasible',
     [('zero export', 3)], []),
    (19, 'Three Line Diagram', 'Kompatibilitas SolarLog-inverter',
     [('solar log', 2)], []),
    (19, 'Three Line Diagram', 'Catatan: SPD & fuse integrated',
     [('note 1', 2)], []),
    (19, 'Three Line Diagram', 'Catatan: DC disconnect integrated',
     [('note 1', 2)], []),

    # ---- 20. Communication System Wiring Diagram ----
    (20, 'Communication System', 'Komponen communication lengkap',
     [('solar log', 2), ('modem', 2), ('weather', 2), ('power meter', 2)], []),
    # (simplified for brevity — full version in dedReviewData.ts)

    # ---- 21. Electrical Panel Component Layout ----
    (21, 'Electrical Panel', 'Clearance antar komponen',
     [('clearance', 2), ('panel', 1), ('acdb', 1)], []),
    (21, 'Electrical Panel', 'Cover busbar akrilik',
     [('busbar', 2), ('cover', 1)], []),
    (21, 'Electrical Panel', 'Komponen panel lengkap',
     [('bom', 3), ('bill of material', 3), ('mccb', 1), ('mcb', 1), ('spd', 1)], []),
    (21, 'Electrical Panel', 'Deskripsi material panel',
     [ ('ms', 2), ('powder coating', 2), ('ral', 2)], []),
    (21, 'Electrical Panel', 'Coating & finishing',
     [('powder coating', 2)], []),
    (21, 'Electrical Panel', 'IP rating',
     [('ip6', 3), ('ip4', 2), ('ip', 1)], []),
    (21, 'Electrical Panel', 'Power socket min 4',
     [('stop kontak', 2), ('socket', 2), ('power outlet', 2)], []),
    (21, 'Electrical Panel', 'Jarak clamping kabel',
     [('cable duct', 2)], []),
    (21, 'Electrical Panel', 'Bending radius kabel',
     [('bending radius', 3)], []),
    (21, 'Electrical Panel', 'Entry-terminal cukup jarak',
     [('cable gland', 2), ('entry', 1)], []),
    (21, 'Electrical Panel', 'Single Line Diagram Interlock',
     [('sld', 2), ('interlock', 2)], []),
    (21, 'Electrical Panel', 'MCB vertikal',
     [('mcb', 1)], []),
    (21, 'Electrical Panel', 'Ukuran busbar',
     [('busbar', 2), ('cu', 1)], []),
    (21, 'Electrical Panel', 'Cable layout outgoing',
     [('cable layout', 2)], []),
    (21, 'Electrical Panel', 'Kisi-kisi (>=500kWp)',
     [(), ()], []),
    (21, 'Electrical Panel', 'Exhaust fan (>=1500kWp)',
     [('exhaust', 2), ('fan', 1)], []),
    (21, 'Electrical Panel', 'Entry point cable gland',
     [('cable gland', 2), ('entry', 1)], []),
    (21, 'Electrical Panel', 'Proteksi komponen',
     [('mcb', 2), ('fuse', 2)], []),
    (21, 'Electrical Panel', 'Pilot lamp RGB',
     [('pilot lamp', 3)], []),
    (21, 'Electrical Panel', 'Power meter accuracy',
     [('pm5560', 2), ('class 0', 2)], []),
    (21, 'Electrical Panel', 'Meter parameter',
     [('power meter', 2), ('pm', 1)], []),
    (21, 'Electrical Panel', 'Detail CT (posisi, arah)',
     [('ct', 2), ('busbar', 1)], []),

    # ---- 22. FAT Report ----
    (22, 'FAT Report', 'Laporan FAT Electrical Panel',
     [('fat report', 3), ('fat', 2), ('factory acceptance', 3)], []),

    # ---- 23. String Configuration ----
    (23, 'String Configuration', 'Array diberi nomor',
     [(r'a\d{2}', 2)], []),
    (23, 'String Configuration', 'Modul diberi nomor',
     [(r'm\d+', 2)], []),
    (23, 'String Configuration', 'Diagram koneksi 1 string',
     [('string', 2), ('koneksi', 1)], []),
    (23, 'String Configuration', '1 inverter = 1 orientasi',
     [('orientasi', 2), ('inverter', 1)], []),
    (23, 'String Configuration', 'Terminal +/- berdekatan',
     [('string', 1)], []),
    (23, 'String Configuration', 'Leap connection/jumper',
     [('jumper', 3), ('leap', 3)], []),
    (23, 'String Configuration', 'MC4 connector',
     [('mc4', 3)], []),
    (23, 'String Configuration', 'Warna berbeda per inverter',
     [('warna', 2), ('color', 2)], []),
    (23, 'String Configuration', 'MPPT ke string tilt/azimuth sama',
     [('mppt', 2), ('orientasi', 1)], []),

    # ---- 24. Grounding ----
    (24, 'Grounding', 'Design grounding sesuai standar',
     [('grounding', 3), ('diagram', 1)], []),
    (24, 'Grounding', 'Ukuran & jenis kabel grounding',
     [('nya', 2), ('mm2', 1), ('grounding', 1)], []),
    (24, 'Grounding', 'Ukuran sesuai size PLTS',
     [('mm2', 1), ('grounding', 1)], []),
    (24, 'Grounding', 'Grounding komponen lengkap',
     [('grounding', 2), ('array', 1), ('inverter', 1), ('panel', 1)], []),
    (24, 'Grounding', 'Grounding atap pakai NYA',
     [('nya', 2)], []),

    # ---- 25. PV Array Grounding ----
    (25, 'PV Array Grounding', 'Koneksi grounding sesuai PUIL',
     [('grounding clip', 3), ('lug', 2)], []),
    (25, 'PV Array Grounding', 'Grounding clip tiap mid clamp',
     [('grounding clip', 3)], []),
    (25, 'PV Array Grounding', 'Grounding antar array bukan tray',
     [('nya', 2), ('grounding', 1)], []),
    (25, 'PV Array Grounding', 'Ukuran grounding lug sesuai rel',
     [('lug', 2), ('al6005', 2)], []),
    (25, 'PV Array Grounding', 'Tiap rail terpasang grounding lug',
     [('grounding lug', 3)], []),
    (25, 'PV Array Grounding', 'Detail clip & lug sesuai',
     [('grounding clip', 2), ('grounding lug', 2)], []),
    (25, 'PV Array Grounding', 'Detail komponen grounding',
     [('susp', 2), ('al6005', 2)], []),
    (25, 'PV Array Grounding', 'Koneksi grounding antar modul & array',
     [('grounding', 2), ('clip', 1)], []),
    (25, 'PV Array Grounding', 'Grounding antar PV array kabel + lug',
     [ ('lug', 2), ('kabel', 1)], []),

    # ---- 26. Mounting ----
    (26, 'PV Array Mounting', 'Skema pemasangan PV array',
     [('sun star', 2), ('l-feet', 3), ('mounting', 1)], []),
    (26, 'PV Array Mounting', 'Clamp sesuai frame modul',
     [('mid clamp', 3), ('end clamp', 3)], []),
    (26, 'PV Array Mounting', 'Detail ukuran bolt clamp',
     [('bolt', 2), ('m8', 2)], []),
    (26, 'PV Array Mounting', 'Waterproofing',
     [('waterproof', 2), ('washer', 2), ('sealent', 2)], []),
    (26, 'PV Array Mounting', '1 set L-Feet 1 pabrikan',
     [('l-feet', 3), ('sun star', 2)], []),
    (26, 'PV Array Mounting', 'Ukuran end clamp sesuai manual',
     [('end clamp', 3), ('kit', 1)], []),
    (26, 'PV Array Mounting', 'Sudut pemasangan terhadap horizontal',
     [(r'\d+ derajat', 2)], []),
    (26, 'PV Array Mounting', 'Detail 2D/3D komponen',
     [('top view', 1), ('front view', 1), ('side view', 1)], []),
    (26, 'PV Array Mounting', 'Detail merk, tipe, bahan',
     [('al6005', 2), ('susp', 2)], []),
    (26, 'PV Array Mounting', 'PV mounting sesuai rekomendasi modul',
     [('mounting', 1), ('rail', 1)], []),
    (26, 'PV Array Mounting', 'Komponen tahan karat',
     [('sus304', 2), ('al6005', 2), ('anodized', 2)], []),
    (26, 'PV Array Mounting', 'Jumlah blok & beban ballast',
     [('ballast', 3)], []),

    # ---- 27. Walkway, Tray & Plumbing ----
    (27, 'Walkway, Tray & Plumbing', 'Skema pemasangan terintegrasi',
     [('walkway', 2), ('tray', 1), ('pipa', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Susunan tidak mengganggu kabel',
     [('walkway', 1), ('tray', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Gambar susunan PV+walkway+tray+pipa',
     [('walkway', 2), ('tray', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Jarak antar objek min 40cm',
     [('jarak', 1), ('mm', 1), (r'\d+mm', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Detail mounting tiap posisi',
     [('walkway', 2), ('mounting', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Jarak ke ujung atap min 1m',
     [('jarak', 1), (r'\d+mm', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Kelas pipa PVC AW / HDPE',
     [('pvc aw', 3), ('hdpe', 2)], []),
    (27, 'Walkway, Tray & Plumbing', 'Ukuran pipa air',
     [('pipa', 1), (r'1/2', 2)], []),
    (27, 'Walkway, Tray & Plumbing', 'Manufacturer walkway',
     [('zam', 2), ('sun star', 2)], []),
    (27, 'Walkway, Tray & Plumbing', 'Titik mounting walkway',
     [('walkway clamp', 3)], []),
    (27, 'Walkway, Tray & Plumbing', 'Support walkway',
     [(r'\d+mm', 1), ('support', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Walkway anti-slip dan drainase',
     [('zam', 2), ('anti-slip', 2)], []),
    (27, 'Walkway, Tray & Plumbing', 'Lebar walkway min 40cm',
     [('walkway', 2), ('mm', 1)], []),
    (27, 'Walkway, Tray & Plumbing', 'Ketebalan walkway',
     [('walkway', 1)], []),

    # ---- 28. Walkway Layout ----
    (28, 'Walkway Layout', 'Layout walkway terpisah',
     [('walkway layout', 3)], []),
    (28, 'Walkway Layout', 'Efektivitas layout walkway',
     [('walkway', 2), ('layout', 1)], []),
    (28, 'Walkway Layout', 'Jarak maks 20m antar walkway',
     [('walkway', 2), ('jarak', 1)], []),
    (28, 'Walkway Layout', 'Struktur atap sesuai',
     [('gording', 2), ('rafter', 2)], []),
    (28, 'Walkway Layout', 'Safety line / lifeline',
     [('lifeline', 3), ('safety line', 3)], []),
    (28, 'Walkway Layout', 'Jarak safety pole max 10m',
     [('safety', 2), ('anchor', 2)], []),
    (28, 'Walkway Layout', 'Posisi walkway jelas',
     [('walkway', 2)], []),
    (28, 'Walkway Layout', 'Keamanan (lifeline + anchor)',
     [('lifeline', 2), ('anchor', 2)], []),
    (28, 'Walkway Layout', 'Layout aman struktural',
     [('walkway', 1), ('lifeline', 1)], []),

    # ---- 29. Plumbing ----
    (29, 'Plumbing', 'Layout plumbing terpisah',
     [('plumbing', 2), ('water pipe', 2)], []),
    (29, 'Plumbing', 'Pompa terlindung sinar & hujan',
     [ ('pump house', 3), ('pompa', 2)], []),
    (29, 'Plumbing', 'Drawing rumahan pompa',
     [('pump house', 3)], []),
    (29, 'Plumbing', 'Power pompa jalur permanen',
     [('panel box', 2), ('mcb', 2)], []),
    (29, 'Plumbing', 'SLD power pompa',
     [('sld', 2), ('pompa', 1)], []),
    (29, 'Plumbing', 'MCB & proteksi pompa',
     [('mcb', 2), ('pompa', 1)], []),
    (29, 'Plumbing', 'Titik tapping listrik',
     [('breaker existing', 2)], []),
    (29, 'Plumbing', 'Jalur plumbing sesuai',
     [('pipa', 2), ('water', 1)], []),
    (29, 'Plumbing', 'Deskripsi tipe pipa, dimensi, outlet',
     [('pvc aw', 2)], []),
    (29, 'Plumbing', 'Radius water outlet max 20m',
     [('radius', 2)], []),
    (29, 'Plumbing', 'Titik sambung pipa eksisting',
     [('water source', 2), ('existing', 1)], []),
    (29, 'Plumbing', 'Valve pembuangan',
     [('drain valve', 3)], []),
    (29, 'Plumbing', 'Spesifikasi flow meter',
     [('water meter', 3)], []),
    (29, 'Plumbing', 'Lokasi flow meter',
     [('flow meter', 3)], []),
    (29, 'Plumbing', 'Lokasi pompa',
     [('pompa', 2), ('location', 1)], []),
    (29, 'Plumbing', 'Tipe pompa centrifugal',
     [('centrifugal', 2), ('pompa', 1)], []),
    (29, 'Plumbing', 'Head pompa min 30m',
     [(r'\d+m', 1), ('pompa', 1)], []),
    (29, 'Plumbing', 'Debit pompa min 30L/min',
     [(r'\d+ l/min', 2)], []),
    (29, 'Plumbing', 'Pressure gauge area atap',
     [('pressure', 2)], []),
    (29, 'Plumbing', 'Pompa sizing tool',
     [('pompa', 1)], []),
    (29, 'Plumbing', 'Auto shutoff kran tertutup',
     [('automatic', 2)], []),

    # ---- 30. Access Ladder ----
    (30, 'Access Ladder', 'Material tahan karat',
     [('hollow cylinder', 2), ('unp', 2), ('anti-rust', 2)], []),
    (30, 'Access Ladder', 'Anak tangga silinder',
     [('hollow cylinder', 3)], []),
    (30, 'Access Ladder', 'Jarak anak tangga 24-36cm',
     [('mm', 1)], []),
    (30, 'Access Ladder', 'Jarak ke dinding min 18cm',
     [('mm', 1), ('wall', 1)], []),
    (30, 'Access Ladder', 'Lebar tangga min 41cm',
     [('mm', 1)], []),
    (30, 'Access Ladder', 'Detail drawing + dimensi',
     [('front view', 1), ('side view', 1), ('dimensi', 1)], []),
    (30, 'Access Ladder', 'Bordes tiap >=10m',
     [('platform', 2)], []),
    (30, 'Access Ladder', 'Bordes lubang anti genangan',
     [('expanded metal', 3)], []),
    (30, 'Access Ladder', 'Safety terpenuhi',
     [('handrail', 2), ('handle', 1)], []),
    (30, 'Access Ladder', 'Pelindung telungkup',
     [('platform', 1)], []),
    (30, 'Access Ladder', 'Tangga + telungkup > atap',
     [('platform', 1), ('roof', 1)], []),
    (30, 'Access Ladder', 'Platform + handle ujung',
     [('platform', 2)], []),
    (30, 'Access Ladder', 'Dimensi platform transisi',
     [('platform', 2), ('mm', 1)], []),
    (30, 'Access Ladder', 'Bangunan tergambar jelas',
     [('roof', 1), ('wall', 1)], []),

    # ---- 31. Lightning Protection ----
    (31, 'Lightning Protection', 'Coverage lightning existing & tambahan',
     [('lightning', 3), ('petir', 3)], []),
    (31, 'Lightning Protection', 'Lightning >200kWp wajib ada',
     [('lightning', 3), ('petir', 3)], []),
    (31, 'Lightning Protection', 'Detail elektroda',
     [ ('lightning', 2), ('rod', 2)], []),
    (31, 'Lightning Protection', 'Jalur lightning conductor',
     [('lightning', 2), ('conductor', 2)], []),
    (31, 'Lightning Protection', 'Jarak conductor ke PV >60cm',
     [('lightning', 2)], []),
    (31, 'Lightning Protection', 'Jarak rod ke tray >1m',
     [('lightning', 2)], []),
    (31, 'Lightning Protection', 'Spesifikasi kabel & grounding rod',
     [('lightning', 2), ('grounding rod', 2)], []),
    (31, 'Lightning Protection', 'Layout jelas (titik, jalur, tanam)',
     [('lightning', 2)], []),

    # ---- 32. PVsyst ----
    (32, 'PVsyst Simulation', 'Kemiringan & azimuth sesuai lapangan',
     [('pvsyst', 3), ('azimuth', 1), ('tilt', 1)], []),
    (32, 'PVsyst Simulation', 'GHI dari SolarGis',
     [ ('solar gis', 3), ('solargis', 3)], []),
    (32, 'PVsyst Simulation', 'Diffuse, suhu, wind dari Meteonorm',
     [('meteonorm', 3)], []),
    (32, 'PVsyst Simulation', 'Lower temp = 10',
     [('lower temp', 2), (r'-10', 2)], []),
    (32, 'PVsyst Simulation', 'Soiling Loss = 3%',
     [('soiling', 3)], []),
    (32, 'PVsyst Simulation', 'LID Loss',
     [('lid', 3)], []),
    (32, 'PVsyst Simulation', 'Near shading: linear',
     [('near shading', 3), ('iso-shadings', 3)], []),
    (32, 'PVsyst Simulation', 'Calculation mode: Fast',
     [('calculation', 1)], []),
    (32, 'PVsyst Simulation', 'PR sesuai kontrak',
     [('performance ratio', 2), ('pr', 1)], []),
    (32, 'PVsyst Simulation', 'Komponen vendor sama',
     [('pvsyst', 2), ('module', 1), ('inverter', 1)], []),
    (32, 'PVsyst Simulation', 'Probability P50/P90',
     [('p50', 3), ('p90', 3)], []),
    (32, 'PVsyst Simulation', 'Simulasi soiling',
     [('soiling', 2)], []),
    (32, 'PVsyst Simulation', 'Zip file & pdf report',
     [('pvsyst', 2)], []),

    # ---- 33. Cable Schedule ----
    (33, 'Cable Schedule', 'Kolom From - To',
     [('cable schedule', 3), ('from', 1), ('to', 1)], []),
    (33, 'Cable Schedule', 'Kabel PV, grounding, interkoneksi',
     [('cable schedule', 2), ('xlre', 1), ('nya', 1), ('nyy', 1)], []),
    (33, 'Cable Schedule', 'Kolom jenis, brand, ukuran',
     [('cable schedule', 2), ('spec', 1), ('size', 1)], []),
    (33, 'Cable Schedule', 'Kolom voltage drop',
     [('voltage drop', 3), ('vdrop', 2)], []),
    (33, 'Cable Schedule', 'Estimasi panjang kabel',
     [('m', 1), ('length', 1)], []),
    (33, 'Cable Schedule', 'Panjang DC 0-240m',
     [('m', 1)], []),
    (33, 'Cable Schedule', 'Total cable run',
     [('cable run', 2)], []),
    (33, 'Cable Schedule', 'Template Xurya',
     [('from', 1), ('to', 1), ('vdrop', 1)], []),

    # ---- 34. Cable Tray ----
    (34, 'Cable Tray', 'Layout tray terpisah',
     [('cable tray', 3), ('tray details', 3)], []),
    (34, 'Cable Tray', 'Jarak tray ke atap',
     [('tray', 1), ('clearance', 1)], []),
    (34, 'Cable Tray', 'Crossing antar array',
     [('tray bridge', 3)], []),
    (34, 'Cable Tray', 'End plate tray',
     [('end plate', 3)], []),
    (34, 'Cable Tray', 'Cover tray clamp',
     [('clam', 2), ('tray', 1)], []),
    (34, 'Cable Tray', 'Clamp tiap 120cm',
     [(r'\d.\dm', 1), ('clamp', 1)], []),
    (34, 'Cable Tray', 'Cover clamp baut',
     [('bolt', 2)], []),
    (34, 'Cable Tray', 'Sambungan antar tray',
     [('jointer', 3), ('grounding jumper', 2)], []),
    (34, 'Cable Tray', 'Percabangan antar tray',
     [('tee', 2), ('elbow', 2)], []),
    (34, 'Cable Tray', 'Tidak ada sisi tajam',
     [('round head', 2), ('bolt', 1)], []),
    (34, 'Cable Tray', 'Bolt round head',
     [('round head bolt', 3)], []),
    (34, 'Cable Tray', 'Sambungan tray di BOS',
     [('tray', 1), ('bos', 1)], []),
    (34, 'Cable Tray', 'Kabel PV masuk tray',
     [('flex bushing', 3)], []),
    (34, 'Cable Tray', 'Connector conduit',
     [('flexible', 1), ('conduit', 2)], []),
    (34, 'Cable Tray', 'Elbow/riser di belokan',
     [('elbow', 2), ('riser', 2)], []),
    (34, 'Cable Tray', 'Radius belokan',
     [('radius', 2), ('r300', 2)], []),
    (34, 'Cable Tray', 'Grounding antar tray',
     [('grounding jumper', 3)], []),
    (34, 'Cable Tray', 'Ketebalan tray min 1.2mm',
     [('1.2mm', 3), ('thickness', 2)], []),
    (34, 'Cable Tray', 'Material tray',
     [('sphc', 3)], []),
    (34, 'Cable Tray', 'Finishing HDG',
     [('hotdip', 3), ('hdg', 2)], []),
    (34, 'Cable Tray', 'Jarak tray bertumpuk',
     [('tray', 1)], []),
    (34, 'Cable Tray', 'Detail support tray',
     [('unp', 2), ('angle bar', 2)], []),
    (34, 'Cable Tray', 'Jarak support tray',
     [('support', 2), ('1200mm', 2)], []),
    (34, 'Cable Tray', 'Kapasitas kabel per tray',
     [('fill ratio', 2)], []),
    (34, 'Cable Tray', 'Fill ratio <40%',
     [('fill ratio', 2)], []),
    (34, 'Cable Tray', 'Trifoil RST-TSR-RST',
     [('trifoil', 3), ('rst', 2), ('tsr', 2)], []),

    # ---- 35. Analisa Struktur Atap ----
    (35, 'Analisa Struktur Atap', 'Seluruh gedung dianalisis',
     [('struktur', 3), ('analisa', 3), ('structural', 3), ('analysis', 2),
      ('gedung', 2), ('roof', 1)], []),
    (35, 'Analisa Struktur Atap', 'Acuan standar perhitungan',
     [('struktur', 2), ('standard', 1)], []),
    (35, 'Analisa Struktur Atap', 'Area yang dianalisis sesuai',
     [('struktur', 2)], []),
    (35, 'Analisa Struktur Atap', 'Asumsi sesuai design',
     [('struktur', 2)], []),
    (35, 'Analisa Struktur Atap', 'Kesimpulan approved/tidak',
     [('struktur', 2)], []),
    (35, 'Analisa Struktur Atap', 'Area aman/tidak digambar',
     [('struktur', 2)], []),
    (35, 'Analisa Struktur Atap', 'Rekomendasi hasil',
     [('struktur', 2)], []),
]

# =========================================================================
# Helper: build search pattern from keyword list
# =========================================================================

THRESHOLD = 3  # minimum cumulative weight to count as PASS


def build_text(pdf_folder: str) -> str:
    """Extract text from all PDFs in a folder (recursive)."""
    folder = Path(pdf_folder)
    if not folder.exists():
        print(f"ERROR: Folder not found: {folder}")
        sys.exit(1)

    pdf_files = sorted(folder.rglob('*.pdf'))
    if not pdf_files:
        print(f"WARNING: No PDF files found in {folder}")
        return ""

    all_text = []
    total = len(pdf_files)
    for i, f in enumerate(pdf_files, 1):
        rel = f.relative_to(folder)
        print(f"  [{i}/{total}] Extracting: {rel}")
        try:
            with pdfplumber.open(str(f)) as pdf:
                pages_text = []
                for page in pdf.pages:
                    t = page.extract_text()
                    if t:
                        pages_text.append(t)
                all_text.append(f"\n=== FILE: {rel} ===\n" + "\n".join(pages_text))
        except Exception as e:
            print(f"  ERROR extracting {rel}: {e}")

    return "\n".join(all_text)


def evaluate_item(item_text: str, search_terms: list, fail_terms: list, combined_text: str) -> tuple:
    """
    Evaluate whether a checklist item PASSES or FAILS based on keyword search.
    Returns (status, evidence).
    status: 'pass', 'fail', or 'check'
    evidence: string describing what was found or why it failed
    """
    text_lower = combined_text.lower()

    # Check fail terms first (force FAIL if any found)
    for term in fail_terms:
        if isinstance(term, str) and term.lower() in text_lower:
            return ('fail', f"Negative match: '{term}' found")
        elif isinstance(term, tuple) and len(term) == 2:
            pattern, weight = term
            m = re.search(pattern, text_lower)
            if m:
                return ('fail', f"Negative regex match: '{pattern}' found")

    # Check search terms
    total_weight = 0
    evidence_parts = []
    for term_data in search_terms:
        if isinstance(term_data, str):
            # Simple string search
            if term_data.lower() in text_lower:
                total_weight += 1
                evidence_parts.append(f"'{term_data}'")
        elif isinstance(term_data, tuple) and len(term_data) == 2:
            pattern, weight = term_data
            if pattern == ():
                # Empty tuple = always skip (e.g. conditional item)
                return ('check', 'Kategori kondisional — tidak bisa auto-review')
            m = re.search(pattern, text_lower)
            if m:
                total_weight += weight
                evidence_parts.append(f"'{m.group()}' [{weight}pts]")

    if total_weight >= THRESHOLD:
        evidence = ", ".join(evidence_parts[:3])
        if len(evidence_parts) > 3:
            evidence += f" +{len(evidence_parts)-3} more"
        return ('pass', evidence)
    elif total_weight > 0:
        return ('check', f"Partial match ({total_weight}pts < {THRESHOLD}): {', '.join(evidence_parts[:2])}")
    else:
        return ('fail', 'No matching keywords found in any PDF')


def categorize_status(status: str, item_idx: int, category_id: int) -> str:
    """Override special cases based on known DED patterns."""
    # Datasheet items (categories 5-18) always FAIL if no datasheet PDF
    if 5 <= category_id <= 18:
        if status == 'pass':
            return 'pass'  # if keywords found, it's pass
        return 'fail'  # no datasheet = FAIL (not check)

    # FAT report (22) — needs specific file
    if category_id == 22 and status != 'pass':
        return 'fail'

    # Structural analysis (35) — needs specific file
    if category_id == 35 and status != 'pass':
        return 'fail'

    return status


def main():
    import argparse

    parser = argparse.ArgumentParser(
        description='Analyze DED PDFs against Xurya QC Checklist',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python analyze_ded_pdfs.py "C:/Users/firei/Downloads/DED Project/"
  python analyze_ded_pdfs.py . --output results.json
        """
    )
    parser.add_argument('folder', help='Folder containing DED PDF files')
    parser.add_argument('--output', '-o', default='analysis_output.json',
                        help='Output JSON file (default: analysis_output.json)')
    parser.add_argument('--rfp', '-r', help='Optional RFP PDF for comparison (not yet implemented)')

    args = parser.parse_args()

    print(f"🔍 Analyzing DED PDFs in: {args.folder}")
    print()

    # Extract text
    combined_text = build_text(args.folder)
    word_count = len(combined_text.split())
    print(f"\n📄 Extracted {word_count} words from PDFs")
    print(f"   Characters: {len(combined_text)}")
    print()

    # Evaluate each checklist item
    results = []
    pass_count = 0
    fail_count = 0
    check_count = 0
    total = len(CHECKLIST)

    print(f"📋 Evaluating {total} checklist items...")
    # Track category stats
    cat_stats = {}

    for idx, item in enumerate(CHECKLIST, 1):
        cat_id, cat_name, text, search_terms, fail_terms = item
        status, evidence = evaluate_item(text, search_terms, fail_terms, combined_text)
        status = categorize_status(status, idx, cat_id)

        # Count
        if status == 'pass':
            pass_count += 1
        elif status == 'fail':
            fail_count += 1
        else:
            check_count += 1

        # Category stats
        cat_key = f"{cat_id}. {cat_name}"
        if cat_key not in cat_stats:
            cat_stats[cat_key] = {'id': cat_id, 'pass': 0, 'fail': 0, 'check': 0}
        cat_stats[cat_key][status] += 1

        results.append({
            'id': f"{cat_id}.{idx}",
            'category_id': cat_id,
            'category': cat_name,
            'item': text,
            'status': status,
            'evidence': evidence,
        })

    # Build output
    output = {
        'project': {
            'folder': args.folder,
            'pdfs_analyzed': len(list(Path(args.folder).rglob('*.pdf'))),
            'words_extracted': word_count,
        },
        'summary': {
            'total': total,
            'pass': pass_count,
            'fail': fail_count,
            'check': check_count,
            'approval_rate': round(pass_count / total * 100, 1) if total > 0 else 0,
        },
        'categories': [],
        'items': results,
    }

    # Group by category
    seen_cats = set()
    for r in results:
        ck = f"{r['category_id']}. {r['category']}"
        if ck not in seen_cats:
            seen_cats.add(ck)
            s = cat_stats[ck]
            output['categories'].append({
                'id': r['category_id'],
                'name': r['category'],
                'pass': s['pass'],
                'fail': s['fail'],
                'check': s['check'],
                'total': s['pass'] + s['fail'] + s['check'],
            })

    # Write output
    with open(args.output, 'w', encoding='utf-8') as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    s = output['summary']
    print()
    print(f"{'='*50}")
    print(f"  ✅ RESULTS")
    print(f"{'='*50}")
    print(f"  Total items:  {s['total']}")
    print(f"  PASS:         {s['pass']} ({s['approval_rate']}%)")
    print(f"  FAIL:         {s['fail']} ({round(s['fail']/s['total']*100, 1)}%)")
    print(f"  NEED CHECK:   {s['check']} ({round(s['check']/s['total']*100, 1)}%)")
    print(f"{'='*50}")
    print(f"  Output saved to: {args.output}")
    print()

    # Show category breakdown
    print("📊 Category Breakdown:")
    for c in sorted(output['categories'], key=lambda x: x['id']):
        bar = "█" * c['pass'] + "░" * c['fail'] + "▒" * c['check']
        print(f"  #{c['id']:02d} {c['name'][:30]:30s} P{c['pass']:2d}/F{c['fail']:2d}/C{c['check']:2d} |{bar}|")


if __name__ == '__main__':
    main()
