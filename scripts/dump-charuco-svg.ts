/**
 * Prints, as JSON on stdout, boards drawn by the renderer that every printed sheet uses, for
 * scripts/verify_charuco_raster.py to compare with OpenCV.
 */
import {renderCharucoBoardSvgFragment} from '../src/charuco/board.js';
import {CHARUCO_MARKER_LENGTH_RATIO, PIXELS_PER_MM} from '../src/print/constants.js';

/** Odd and even grids, both orientations, small and large squares. 20 × 25 has all 250 markers. */
const BOARDS = [
    [5, 3, 54],
    [7, 5, 28],
    [3, 5, 101],
    [4, 6, 33],
    [13, 9, 17],
    [20, 25, 10],
] as const;

console.log(
    JSON.stringify(
        BOARDS.map(([squaresX, squaresY, squareMm]) => {
            const markerMm = squareMm * CHARUCO_MARKER_LENGTH_RATIO;
            const width = squaresX * squareMm * PIXELS_PER_MM;
            const height = squaresY * squareMm * PIXELS_PER_MM;
            const geom = {squaresX, squaresY, squareLength: squareMm, markerLength: markerMm};
            return {squaresX, squaresY, squareMm, markerMm, width, height, svg: renderCharucoBoardSvgFragment(width, height, geom)};
        }),
    ),
);
