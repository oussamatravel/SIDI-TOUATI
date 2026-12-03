/**
 * Pure-JS ISO/IEC 18004 QR Code Generator (Model 2, Byte Mode, ECC Level M)
 * Zero external dependencies — generates crisp SVG & matrix data completely offline.
 */

// ECC Level M table for Versions 1..10:
// [totalDataBytes, ecBytesPerBlock, group1Blocks, group1DataBytes, group2Blocks, group2DataBytes, alignmentCoords]
const VERSION_TABLE_M = {
  1:  [16,  10, 1, 16, 0, 0, []],
  2:  [28,  16, 1, 28, 0, 0, [6, 18]],
  3:  [44,  26, 1, 44, 0, 0, [6, 22]],
  4:  [64,  18, 2, 32, 0, 0, [6, 26]],
  5:  [86,  24, 2, 43, 0, 0, [6, 30]],
  6:  [108, 16, 4, 27, 0, 0, [6, 34]],
  7:  [124, 18, 4, 31, 0, 0, [6, 22, 38]],
  8:  [154, 22, 2, 38, 2, 39, [6, 24, 42]],
  9:  [182, 22, 3, 36, 2, 37, [6, 26, 46]],
  10: [216, 26, 4, 43, 1, 44, [6, 28, 50]],
};

// GF(256) with primitive polynomial 0x11D (x^8 + x^4 + x^3 + x^2 + 1)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function getRsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeRsEcc(data, ecCount) {
  const gen = getRsGeneratorPoly(ecCount);
  const res = new Uint8Array(data.length + ecCount);
  res.set(data, 0);
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return Array.from(res.slice(data.length));
}

function getFormatBits(eccLevelBits, maskPattern) {
  const data = (eccLevelBits << 3) | maskPattern;
  let rem = data << 10;
  const gen = 0x537;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= gen << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function getVersionBits(version) {
  let rem = version << 12;
  const gen = 0x1f25;
  for (let bit = 17; bit >= 12; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= gen << (bit - 12);
    }
  }
  return (version << 12) | rem;
}

function encodeDataBytes(utf8Bytes) {
  let version = 1;
  while (version <= 10) {
    const [totalDataBytes] = VERSION_TABLE_M[version];
    const countBits = version <= 9 ? 8 : 16;
    const neededBits = 4 + countBits + utf8Bytes.length * 8;
    if (neededBits <= totalDataBytes * 8) break;
    version++;
  }
  if (version > 10) {
    throw new Error('Text too long for QR Code (max ~213 bytes)');
  }

  const [totalDataBytes, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] = VERSION_TABLE_M[version];
  const countBits = version <= 9 ? 8 : 16;

  // Build bitstream
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(utf8Bytes.length, countBits);
  for (const b of utf8Bytes) pushBits(b, 8);

  const maxBits = totalDataBytes * 8;
  const terminatorLen = Math.min(4, maxBits - bits.length);
  pushBits(0, terminatorLen);

  while (bits.length % 8 !== 0) bits.push(0);

  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataBytes.push(byte);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataBytes.length < totalDataBytes) {
    dataBytes.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into blocks and calculate RS ECC
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;

  for (let i = 0; i < g1Blocks; i++) {
    const block = dataBytes.slice(offset, offset + g1Data);
    offset += g1Data;
    dataBlocks.push(block);
    ecBlocks.push(computeRsEcc(block, ecPerBlock));
  }
  for (let i = 0; i < g2Blocks; i++) {
    const block = dataBytes.slice(offset, offset + g2Data);
    offset += g2Data;
    dataBlocks.push(block);
    ecBlocks.push(computeRsEcc(block, ecPerBlock));
  }

  // Interleave codewords
  const codewords = [];
  const maxDataLen = Math.max(g1Data, g2Data);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) codewords.push(block[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const ec of ecBlocks) {
      codewords.push(ec[i]);
    }
  }

  return { version, codewords };
}

function buildMatrix(version, codewords) {
  const size = 17 + 4 * version;
  const modules = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
  const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

  const setFunc = (r, c, val) => {
    if (r >= 0 && r < size && c >= 0 && c < size) {
      modules[r][c] = val ? 1 : 0;
      isFunc[r][c] = 1;
    }
  };

  // Finder patterns + separators
  const drawFinder = (top, left) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6);
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setFunc(rr, cc, inOuter || inInner ? 1 : 0);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const bit = i % 2 === 0 ? 1 : 0;
    setFunc(6, i, bit);
    setFunc(i, 6, bit);
  }

  // Dark module
  setFunc(size - 8, 8, 1);

  // Alignment patterns
  const alignCoords = VERSION_TABLE_M[version][6];
  for (let i = 0; i < alignCoords.length; i++) {
    for (let j = 0; j < alignCoords.length; j++) {
      const rCenter = alignCoords[i];
      const cCenter = alignCoords[j];
      // Skip finder overlaps
      if ((i === 0 && j === 0) || (i === 0 && j === alignCoords.length - 1) || (i === alignCoords.length - 1 && j === 0)) {
        continue;
      }
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dist = Math.max(Math.abs(dr), Math.abs(dc));
          setFunc(rCenter + dr, cCenter + dc, dist !== 1 ? 1 : 0);
        }
      }
    }
  }

  // Reserve format info areas
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, 0);
      setFunc(i, 8, 0);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFunc(8, size - 1 - i, 0);
  }
  for (let i = 0; i < 7; i++) {
    setFunc(size - 1 - i, 8, 0);
  }

  // Version info areas (versions >= 7)
  if (version >= 7) {
    const vBits = getVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = (vBits >> i) & 1;
      const a = Math.floor(i / 3);
      const b = i % 3;
      setFunc(a, size - 11 + b, bit);
      setFunc(size - 11 + b, a, bit);
    }
  }

  // Place data bits in zigzag
  const bitStream = [];
  for (const cw of codewords) {
    for (let b = 7; b >= 0; b--) {
      bitStream.push((cw >> b) & 1);
    }
  }

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // skip vertical timing column
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset++) {
        const c = right - colOffset;
        if (!isFunc[r][c]) {
          const val = bitIdx < bitStream.length ? bitStream[bitIdx] : 0;
          modules[r][c] = val;
          bitIdx++;
        }
      }
    }
    upward = !upward;
  }

  // Choose best mask (0..7)
  const maskFns = [
    (r, c) => (r + c) % 2 === 0,
    (r, c) => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
  ];

  const applyFormat = (grid, maskId) => {
    const fBits = getFormatBits(0b00, maskId); // 0b00 = ECC Level M
    for (let i = 0; i < 6; i++) grid[8][i] = (fBits >> (14 - i)) & 1;
    grid[8][7] = (fBits >> 8) & 1;
    grid[8][8] = (fBits >> 7) & 1;
    grid[7][8] = (fBits >> 6) & 1;
    for (let i = 9; i < 15; i++) grid[14 - i][8] = (fBits >> (14 - i)) & 1;

    for (let i = 0; i < 7; i++) grid[size - 1 - i][8] = (fBits >> (14 - i)) & 1;
    for (let i = 7; i < 15; i++) grid[8][size - 15 + i] = (fBits >> (14 - i)) & 1;
  };

  const evaluatePenalty = (grid) => {
    let penalty = 0;
    // Rule 1: 5+ consecutive same color in row/col
    for (let r = 0; r < size; r++) {
      let runLen = 1;
      for (let c = 1; c < size; c++) {
        if (grid[r][c] === grid[r][c - 1]) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }
    for (let c = 0; c < size; c++) {
      let runLen = 1;
      for (let r = 1; r < size; r++) {
        if (grid[r][c] === grid[r - 1][c]) {
          runLen++;
        } else {
          if (runLen >= 5) penalty += 3 + (runLen - 5);
          runLen = 1;
        }
      }
      if (runLen >= 5) penalty += 3 + (runLen - 5);
    }

    // Rule 2: 2x2 blocks
    for (let r = 0; r < size - 1; r++) {
      for (let c = 0; c < size - 1; c++) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
          penalty += 3;
        }
      }
    }

    // Rule 3: finder-like pattern 1011101 + 4 zeros before or after
    const matchPattern = (line) => {
      let hits = 0;
      for (let i = 0; i <= line.length - 11; i++) {
        const isPat1 =
          line[i] === 1 && line[i + 1] === 0 && line[i + 2] === 1 && line[i + 3] === 1 &&
          line[i + 4] === 1 && line[i + 5] === 0 && line[i + 6] === 1 &&
          line[i + 7] === 0 && line[i + 8] === 0 && line[i + 9] === 0 && line[i + 10] === 0;
        const isPat2 =
          line[i] === 0 && line[i + 1] === 0 && line[i + 2] === 0 && line[i + 3] === 0 &&
          line[i + 4] === 1 && line[i + 5] === 0 && line[i + 6] === 1 && line[i + 7] === 1 &&
          line[i + 8] === 1 && line[i + 9] === 0 && line[i + 10] === 1;
        if (isPat1 || isPat2) hits++;
      }
      return hits * 40;
    };
    for (let r = 0; r < size; r++) penalty += matchPattern(grid[r]);
    for (let c = 0; c < size; c++) {
      const col = new Int8Array(size);
      for (let r = 0; r < size; r++) col[r] = grid[r][c];
      penalty += matchPattern(col);
    }

    // Rule 4: proportion of dark modules
    let darkCount = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (grid[r][c] === 1) darkCount++;
      }
    }
    const percent = (darkCount * 100) / (size * size);
    const prev5 = Math.floor(Math.abs(percent - 50) / 5);
    penalty += prev5 * 10;

    return penalty;
  };

  let bestGrid = null;
  let bestPenalty = Infinity;

  for (let maskId = 0; maskId < 8; maskId++) {
    const candidate = modules.map((row, r) =>
      row.map((val, c) => (isFunc[r][c] ? val : maskFns[maskId](r, c) ? val ^ 1 : val))
    );
    applyFormat(candidate, maskId);
    const p = evaluatePenalty(candidate);
    if (p < bestPenalty) {
      bestPenalty = p;
      bestGrid = candidate;
    }
  }

  return bestGrid;
}

export function generateQrMatrix(text) {
  const utf8Bytes = new TextEncoder().encode(text);
  const { version, codewords } = encodeDataBytes(utf8Bytes);
  return buildMatrix(version, codewords);
}

export function generateQrSvgMarkup(text, { size = 160, margin = 2, fgColor = '#0f172a', bgColor = '#ffffff' } = {}) {
  const matrix = generateQrMatrix(text);
  const n = matrix.length;
  const total = n + margin * 2;
  let path = '';
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (matrix[r][c] === 1) {
        path += `M${c + margin},${r + margin}h1v1h-1z`;
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bgColor}"/><path d="${path}" fill="${fgColor}"/></svg>`;
}
