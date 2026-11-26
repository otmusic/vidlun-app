#!/usr/bin/env python3
"""Renders the share images (site/og/og-<lang>.jpg, 1200 x 630). site/build.mjs
--og writes them as pages, the hero's headline beside the phone on its home
screen, and site/tools/render.swift renders each through WebKit. Run from
anywhere:
    python3 site/tools/og.py
"""
import pathlib, subprocess, tempfile
ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'site/og'
OUT.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    TMP = pathlib.Path(tmp)
    subprocess.run(['node', str(ROOT / 'site/build.mjs'), '--og', str(TMP)], check=True)
    for lang in ('uk', 'en'):
        png = TMP / f'og-{lang}.png'
        subprocess.run(['swift', str(ROOT / 'site/tools/render.swift'), str(TMP / f'og-{lang}.html'), str(png), '1200', '630'], check=True)
        subprocess.run(['sips', '-s', 'format', 'jpeg', '-s', 'formatOptions', '84', '-Z', '1200', str(png), '--out', str(OUT / f'og-{lang}.jpg')], check=True, capture_output=True)
        print('wrote', OUT / f'og-{lang}.jpg')
