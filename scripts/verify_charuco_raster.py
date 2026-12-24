#!/usr/bin/env python3
"""Check the boards skellychart prints against OpenCV.

Draws the printed SVG of several boards (scripts/dump-charuco-svg.ts), then asserts that every edge is
within 1 px (1/12 mm) of OpenCV's own CharucoBoard.generateImage, which rounds some marker cells the other
way, and that OpenCV detects every marker and corner. The 20 x 25 board has all 250 markers.
"""

from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess

import cv2
import numpy as np

REPO_ROOT = pathlib.Path(__file__).resolve().parents[1]


def printed_boards() -> list[dict]:
    npx = shutil.which("npx")
    if npx is None:
        raise SystemExit("npx not found on PATH (install Node.js / npm).")
    cmd = [npx, "tsx", str(REPO_ROOT / "scripts" / "dump-charuco-svg.ts")]
    return json.loads(subprocess.run(cmd, cwd=REPO_ROOT, check=True, stdout=subprocess.PIPE).stdout)


def draw(svg: str, width: int, height: int) -> np.ndarray:
    """Raster of the two shapes the board SVG uses: a rect per square, a path of cells per marker."""
    img = np.full((height, width), 255, np.uint8)
    for x, y, w, h in re.findall(r'<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"/>', svg):
        img[int(y) : int(y) + int(h), int(x) : int(x) + int(w)] = 0
    for mx, my, path in re.findall(r'<g transform="translate\((\d+) (\d+)\)"[^>]*><path d="([^"]*)"', svg):
        for cell in re.findall(r"M(\d+) (\d+)h(\d+)v(\d+)h-\d+z", path):
            x, y, w, h = map(int, cell)
            x, y = x + int(mx), y + int(my)
            img[y : y + h, x : x + w] = 0
    return img


def problems(b: dict) -> list[str]:
    dictionary = cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_4X4_250)
    board = cv2.aruco.CharucoBoard((b["squaresX"], b["squaresY"]), b["squareMm"], b["markerMm"], dictionary)
    printed = draw(b["svg"], b["width"], b["height"])
    found = []

    # A difference that is at most 1 px thick has no 2 x 2 block, so this erosion removes all of it.
    differs = (printed != board.generateImage((b["width"], b["height"]))).astype(np.uint8)
    thick = cv2.erode(differs, np.ones((2, 2), np.uint8), borderType=cv2.BORDER_CONSTANT, borderValue=0)
    if thick.any():
        y, x = np.argwhere(thick)[0]
        found.append(f"differs from OpenCV by more than 1 px, first near x={x} y={y}")

    # Quarter scale (3 px/mm) with a white margin, about what a camera sees.
    view = cv2.resize(printed, None, fx=0.25, fy=0.25, interpolation=cv2.INTER_AREA)
    view = cv2.copyMakeBorder(view, 60, 60, 60, 60, cv2.BORDER_CONSTANT, value=255)
    _, corners, _, markers = cv2.aruco.CharucoDetector(board).detectBoard(view)
    for name, ids, count in (
        ("markers", markers, b["squaresX"] * b["squaresY"] // 2),
        ("corners", corners, (b["squaresX"] - 1) * (b["squaresY"] - 1)),
    ):
        got = [] if ids is None else sorted(ids.ravel().tolist())
        if got != list(range(count)):
            found.append(f"OpenCV finds {len(got)} {name}, not exactly ids 0 to {count - 1}")
    return found


def main() -> None:
    failed = False
    boards = printed_boards()
    for b in boards:
        for problem in problems(b):
            failed = True
            print(f"FAIL: {b['squaresX']}x{b['squaresY']} at {b['squareMm']} mm: {problem}")
    if failed:
        raise SystemExit(1)
    print(f"OK: {len(boards)} printed boards are within 1 px of OpenCV {cv2.__version__}, and it detects every marker and corner.")


if __name__ == "__main__":
    main()
