export const ARUCO_MARKER_SIZE_4X4 = 4;

/** Decode marker id rotation-0 bytes into a 4×4 grid of 0/1 (OpenCV `Dictionary::getBitsFromByteList`). */
export function getBitsFromByteList(byteListRot0: Uint8Array, markerSize: number): Uint8Array {
    const bits = new Uint8Array(markerSize * markerSize);
    const base2List = [128, 64, 32, 16, 8, 4, 2, 1];
    let currentByteIdx = 0;
    let currentByte = byteListRot0[0]!;
    let currentBit = 0;
    const totalBits = markerSize * markerSize;
    let o = 0;
    for (let row = 0; row < markerSize; row++) {
        for (let col = 0; col < markerSize; col++) {
            if (currentByte >= base2List[currentBit]!) {
                bits[o] = 1;
                currentByte -= base2List[currentBit]!;
            }
            o++;
            currentBit++;
            if (currentBit === 8) {
                currentByteIdx++;
                currentByte =
                    currentByteIdx < byteListRot0.length ? byteListRot0[currentByteIdx]! : 0;
                if (8 * (currentByteIdx + 1) > totalBits) {
                    currentBit = 8 * (currentByteIdx + 1) - totalBits;
                } else {
                    currentBit = 0;
                }
            }
        }
    }
    return bits;
}
