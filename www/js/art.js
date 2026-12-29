'use strict';
/* Ilustrações próprias em SVG. Todas usam o mesmo contorno para manter o estilo. */
const Art = (() => {
  const INK = '#2b1854';
  const C = {
    gold: '#ffc83d', gold2: '#e89a12', green: '#3ed27a', green2: '#1c9c55', blue: '#48a9ff', blue2: '#2470d8',
    purple: '#9b6bff', purple2: '#6b3fd4', red: '#ff6675', red2: '#d63a55', orange: '#ff9a45', cream: '#fff3d6',
    white: '#ffffff', gray: '#c9c4dd', gray2: '#8d86ab', brown: '#b87444', brown2: '#8a5030', sky: '#bfe6ff', skin: '#ffc99a'
  };
  const P = (d, fill, extra = '') => `<path d="${d}" fill="${C[fill] || fill}" ${extra}/>`;
  const R = (x, y, w, h, fill, r = 3, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${C[fill] || fill}" ${extra}/>`;
  const O = (cx, cy, r, fill, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${C[fill] || fill}" ${extra}/>`;
  const L = (d, color = INK, width = 3) => `<path d="${d}" fill="none" stroke="${C[color] || color}" stroke-width="${width}"/>`;
  const flat = 'stroke="none"';
  const shine = d => L(d, 'rgba(255,255,255,.75)', 2.5);

  const coin = (x, y, r) => O(x, y, r, 'gold') + O(x, y, r * 0.64, 'gold2', flat) + L(`M${x} ${y - r * 0.38}v${r * 0.76}`, 'cream', r * 0.24);
  const windows = (x, y, cols, rows, dx, dy, w = 6, h = 6, fill = 'sky') => {
    let s = '';
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) s += R(x + i * dx, y + j * dy, w, h, fill, 1.5, 'stroke-width="2"');
    return s;
  };
  const awning = (x, y, w, color) => {
    const s = w / 4;
    let out = P(`M${x + 3} ${y - 9}h${w - 6}l5 11h${-w - 4}z`, color);
    for (let i = 0; i < 4; i++) out += P(`M${x - 2 + i * (s + 1)} ${y + 2}h${s + 1}v3a${(s + 1) / 2} ${(s + 1) / 2} 0 0 1 ${-s - 1} 0z`, i % 2 ? 'white' : color);
    return out;
  };
  const wheel = (x, y, r = 7) => O(x, y, r, INK) + O(x, y, r * 0.45, 'gray', flat);
  const car = (body, color, glass) => P(body, color) + P(glass, 'sky') + R(55, 37, 5, 6, 'gold', 2) + R(4, 38, 5, 5, 'red', 2) + wheel(18, 47) + wheel(47, 47);

  const icons = {
    /* navegação */
    home: () => R(43, 9, 8, 15, 'red2') + P('M11 30h42v26H11z', 'cream') + P('M5 33L32 9l27 24-5 5-22-19-22 19z', 'red') + R(26, 38, 12, 18, 'brown', 3) + O(35, 48, 1.6, 'gold', flat) + R(15, 38, 8, 8, 'blue') + R(42, 38, 8, 8, 'blue') + shine('M13 30L30 15') + P('M5 56h54v4H5z', 'green'),
    briefcase: () => L('M23 20v-6a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v6', INK, 5) + R(6, 19, 52, 37, 'brown', 8) + P('M6 30c10 9 42 9 52 0v-3a8 8 0 0 0-8-8H14a8 8 0 0 0-8 8z', 'orange') + R(27, 32, 10, 10, 'gold', 3) + shine('M12 25h14') + L('M10 49h44', 'brown2', 2),
    store: () => R(9, 26, 46, 31, 'cream') + R(14, 36, 15, 13, 'blue') + R(36, 35, 13, 22, 'purple') + O(39.5, 47, 1.6, 'gold', flat) + shine('M17 40l5-1') + awning(9, 22, 46, 'green') + R(5, 56, 54, 5, 'gray'),
    vault: () => R(5, 7, 45, 45, 'blue', 9) + R(11, 13, 33, 33, 'blue2', 6) + O(27.5, 29.5, 10, 'gray') + L('M27.5 19.5v20M17.5 29.5h20', INK, 2.5) + O(27.5, 29.5, 4, 'gold') + R(10, 52, 8, 7, INK, 2) + R(38, 52, 8, 7, INK, 2) + P('M40 46l6-8h10l6 8-11 14z', 'purple') + L('M40 46h22M46 38l5 8 5-8M51 46v14', INK, 1.8) + coin(12, 52, 8) + shine('M10 18v12'),
    tools: () => `<g transform="rotate(45 32 32)">${P('M27 24a13 13 0 0 1-3-23v11l8 5 8-5V1a13 13 0 0 1-3 23v30a5 5 0 0 1-10 0z', 'gray')}</g><g transform="rotate(-45 32 32)">${R(29, 20, 7, 20, 'gray', 2)}${R(26, 36, 13, 24, 'red', 6)}${P('M28 4h9v12l-3 5h-3l-3-5z', 'gray2')}</g>` + O(32, 32, 3, 'gold'),

    /* empregos */
    flyer: () => `<g transform="rotate(-10 32 32)">${R(14, 8, 34, 46, 'white', 4)}${R(19, 14, 24, 12, 'purple')}${L('M20 33h22M20 40h22M20 47h14', 'gray2')}</g>` + coin(48, 48, 10),
    bucket: () => O(20, 16, 6, 'sky') + O(32, 11, 8, 'white') + O(43, 17, 6, 'sky') + L('M14 28C14 6 50 6 50 28', 'gray2') + P('M10 26h44l-6 32H16z', 'blue') + R(8, 22, 48, 8, 'blue2', 4) + P('M38 38h18v12H38z', 'gold', 'stroke-linejoin="round"') + shine('M18 36l3 16'),
    burger: () => P('M8 29C8 6 56 6 56 29z', 'orange') + O(23, 18, 1.8, 'cream', flat) + O(34, 14, 1.8, 'cream', flat) + O(44, 20, 1.8, 'cream', flat) + P('M7 34q6 9 12 1t13 1q7 8 13-1t12-1v-4H7z', 'green') + R(8, 38, 48, 9, 'brown2', 4) + P('M14 38h24l-10 9z', 'gold') + P('M8 48h48q0 10-10 10H18Q8 58 8 48z', 'orange'),
    bag: () => L('M22 24v-5a10 10 0 0 1 20 0v5', INK, 4) + P('M12 21h40l4 37H8z', 'purple') + P('M12 21h9l-3 37H8z', 'purple2') + O(34, 41, 9, 'gold') + L('M34 36v10M31 39h5', INK, 2),
    taxi: () => R(25, 12, 14, 9, 'white') + car('M4 44v-9q1-5 8-6l8-10q2-2 5-2h16q3 0 5 2l8 10q6 1 6 6v9q0 3-3 3H7q-3 0-3-3z', 'gold', 'M20 29l6-8h6v8zM36 29v-8h5l6 8z'),
    wrench: () => `<g transform="rotate(45 32 32)">${P('M26 25a13 13 0 0 1-3-23v11l9 6 9-6V2a13 13 0 0 1-3 23v30a6 6 0 0 1-12 0z', 'blue')}${O(32, 53, 2.5, INK)}</g>` + coin(14, 50, 9),
    laptop: () => R(11, 11, 42, 33, 'gray', 5) + R(16, 16, 32, 23, 'blue2') + L('M20 33l7-7 6 4 10-10', 'green', 3.5) + P('M4 46h56l-3 8q-1 2-4 2H11q-3 0-4-2z', 'gray') + R(26, 46, 12, 4, 'gray2', 2),
    clipboard: () => R(11, 10, 42, 50, 'brown', 6) + R(16, 17, 32, 38, 'white') + R(23, 5, 18, 11, 'gold', 4) + R(21, 39, 5, 10, 'blue') + R(29, 32, 5, 17, 'purple') + R(37, 25, 5, 24, 'green'),
    tie: () => P('M10 58q0-20 14-23h16q14 3 14 23z', 'blue2') + P('M24 35l8 9 8-9-3-5H27z', 'white') + P('M29 40h6l4 14-7 6-7-6z', 'red') + O(32, 21, 14, 'skin') + P('M18 20q0-15 15-14 14 1 13 14-6-1-10-7-6 7-18 7z', 'brown2') + O(27, 23, 1.6, INK, flat) + O(37, 23, 1.6, INK, flat) + L('M28 29q4 3 8 0', INK, 2),
    globe: () => O(30, 33, 23, 'blue') + P('M14 22q10-12 20-8l-2 8-8 2 2 8-8 2q-6-4-4-12zM36 34l12-2q4 8-4 18l-8 2 2-8-4-4z', 'green') + L('M50 8q9 8 9 20', 'gold', 4) + O(49, 9, 5, 'red'),
    cap: () => P('M14 30v16q18 12 36 0V30z', 'purple2') + P('M2 25L32 11l30 14-30 14z', 'purple') + L('M50 31v17', 'gold', 3) + O(50, 50, 4, 'gold'),

    /* empresas */
    candy: () => L('M45 34v26', 'brown', 4) + O(45, 26, 13, 'red') + L('M45 19a7 7 0 1 1-6 8', 'white', 3) + P('M7 30l8 6-8 8zM37 44l-8 6 8 8z', 'purple', 'transform="translate(-2 0)"') + O(19, 44, 11, 'green') + L('M14 39l10 10M12 45l7 7', 'white', 2.5),
    shop: () => R(10, 25, 44, 32, 'white') + R(15, 34, 14, 14, 'sky') + R(36, 34, 12, 23, 'blue2') + O(22, 43, 4, 'red') + awning(9, 21, 46, 'purple') + R(5, 56, 54, 5, 'gray'),
    sandwich: () => P('M6 27Q32 4 58 27v4H6z', 'orange') + P('M6 32h52l-4 7H10z', 'green') + P('M10 39h44l-5 7H15z', 'red') + P('M8 46h48v4q-3 9-12 9H20q-9 0-12-9z', 'gold') + O(24, 20, 1.8, 'cream', flat) + O(38, 18, 1.8, 'cream', flat),
    garage: () => P('M6 27L32 10l26 17v32H6z', 'gray') + R(13, 32, 38, 27, 'blue2') + L('M14 39h36', 'blue', 2) + P('M18 57v-8l6-7h16l6 7v8z', 'red') + wheel(23, 56, 4) + wheel(41, 56, 4) + O(32, 22, 5, 'gold'),
    dumbbell: () => R(18, 28, 28, 8, 'gray', 2) + R(10, 15, 10, 34, 'purple', 4) + R(44, 15, 10, 34, 'purple', 4) + R(3, 22, 8, 20, 'blue', 3) + R(53, 22, 8, 20, 'blue', 3) + shine('M14 20v12M48 20v12'),
    cloche: () => P('M8 44a24 24 0 0 1 48 0z', 'gray') + O(32, 17, 5, 'gold') + R(3, 44, 58, 7, 'gold', 3) + L('M16 37a17 17 0 0 1 11-11', 'white', 3.5) + P('M16 52h32l-6 7H22z', 'red'),
    cart: () => L('M4 12h9l4 8', INK, 4) + O(26, 20, 8, 'red') + R(33, 10, 11, 18, 'green', 3) + O(47, 21, 7, 'gold') + P('M13 22h47l-7 22H20z', 'blue') + L('M24 26l2 14M36 26v14M48 26l-3 14', 'white', 2.5) + L('M20 44l-2 6h34', INK, 3) + wheel(23, 55, 5) + wheel(48, 55, 5),
    dealer: () => P('M3 21L32 6l29 15v5H3z', 'blue2') + R(8, 26, 48, 33, 'sky', 2) + L('M13 31l8-1', 'white') + P('M12 52v-7l8-2 7-7h13l8 7 5 2v7z', 'red') + wheel(21, 53, 5) + wheel(43, 53, 5) + O(32, 16, 4, 'gold'),
    hotel: () => R(13, 14, 38, 45, 'orange') + R(9, 10, 46, 7, 'red2') + windows(18, 22, 3, 3, 11, 9) + R(26, 48, 12, 11, 'purple') + O(32, 8, 7, 'gold') + L('M32 4v8M28 8h8', INK, 2) + R(5, 58, 54, 4, 'green'),
    factory: () => O(17, 9, 5, 'white') + O(27, 6, 4, 'white') + R(10, 16, 10, 28, 'red') + R(24, 22, 9, 22, 'red2') + P('M6 59V39l16-10v10l17-10v10l19-10v30z', 'gray') + windows(12, 45, 4, 1, 12, 0, 7, 7, 'gold'),

    /* imóveis */
    truck: () => R(4, 18, 36, 27, 'blue', 4) + P('M40 27h11l9 11v7H40z', 'gold') + R(45, 30, 8, 8, 'sky', 2) + L('M10 26h22M10 33h14', 'white') + wheel(16, 48, 7) + wheel(48, 48, 7),
    chip: () => L('M22 6v10M32 6v10M42 6v10M22 48v10M32 48v10M42 48v10M6 22h10M6 32h10M6 42h10M48 22h10M48 32h10M48 42h10', 'gray2', 4) + R(14, 14, 36, 36, 'purple', 7) + R(23, 23, 18, 18, 'sky', 4) + L('M28 32h9M32 28v9', INK, 2),
    plane: () => P('M32 3q6 3 6 14v8l22 13v8l-22-7v11l8 7v5l-14-4-14 4v-5l8-7V39L4 46v-8l22-13v-8q0-11 6-14z', 'blue') + O(32, 15, 3.5, 'white') + L('M32 26v26', 'blue2'),
    power: () => R(5, 46, 54, 12, 'green', 3) + P('M11 46l4-27h11l4 27z', 'gray') + P('M34 46l4-27h11l4 27z', 'gray') + O(21, 11, 6, 'white') + O(45, 10, 7, 'white') + P('M33 27l-9 14h7l-3 13 12-18h-7l4-9z', 'gold'),
    land: () => P('M3 46q29-14 58 0v12q-29 8-58 0z', 'green') + R(29, 30, 7, 20, 'brown') + O(22, 27, 11, 'green2') + O(42, 27, 11, 'green2') + O(32, 18, 14, 'green2') + L('M24 16q4-6 10-5', 'green', 3) + L('M8 44v12M14 43v12M7 49h9', 'brown2', 3),
    bed: () => R(5, 14, 9, 45, 'brown', 3) + R(9, 34, 50, 17, 'white') + P('M25 32h29q5 0 5 6v10H25z', 'purple') + R(14, 29, 13, 11, 'sky', 5) + R(52, 49, 7, 10, 'brown2', 2),
    house: () => R(41, 10, 8, 14, 'brown') + R(11, 30, 42, 28, 'cream') + P('M5 33L32 10l27 23-5 6-22-18-22 18z', 'green') + R(27, 41, 11, 17, 'brown', 3) + windows(15, 40, 1, 1, 0, 0, 8, 8) + windows(42, 40, 1, 1, 0, 0, 8, 8) + R(4, 57, 56, 5, 'green2'),
    apartment: () => R(14, 8, 36, 51, 'blue') + R(11, 6, 42, 7, 'blue2') + windows(19, 18, 3, 4, 10, 9) + R(27, 50, 10, 9, 'brown') + R(6, 58, 52, 4, 'gray'),
    mansion: () => R(5, 34, 54, 24, 'cream') + P('M2 36l13-13 13 13zM36 36l13-13 13 13z', 'purple') + R(19, 24, 26, 34, 'white') + P('M15 27L32 9l17 18z', 'purple2') + R(27, 42, 10, 16, 'gold', 4) + windows(9, 40, 2, 1, 41, 0) + windows(22, 31, 2, 1, 14, 0),
    office: () => P('M6 23L32 7l26 16v5H6z', 'gold') + R(10, 28, 44, 24, 'cream') + R(14, 30, 7, 20, 'white') + R(28, 30, 8, 20, 'white') + R(43, 30, 7, 20, 'white') + R(6, 51, 52, 9, 'gold2') + O(32, 18, 4, 'white'),
    tower: () => L('M32 2v9', INK, 3) + P('M20 14l12-6 12 6v45H20z', 'purple') + R(8, 30, 13, 29, 'blue') + R(43, 24, 13, 35, 'blue2') + windows(25, 18, 2, 5, 9, 8, 5, 5, 'gold') + windows(12, 35, 1, 3, 0, 8, 5, 4) + windows(47, 30, 1, 4, 0, 7, 5, 4) + R(3, 58, 58, 4, 'gray'),

    /* veículos */
    moto: () => wheel(13, 45, 10) + wheel(51, 45, 10) + L('M13 45l11-14h17l10 14M39 19h8l4 26', INK, 5) + P('M20 30q8-9 18-3l8 3-8 11H28z', 'red') + R(12, 24, 17, 7, INK, 3) + O(47, 23, 4, 'gold'),
    hatch: () => car('M5 45V32q0-4 4-5l5-11q1-2 4-2h19q3 0 5 2l10 12q8 1 8 7v10q0 3-3 3H8q-3 0-3-3z', 'green', 'M17 27l3-9h10v9zM34 27v-9h5l8 9z'),
    sedan: () => car('M3 45V35q0-5 8-6l10-10q2-2 5-2h15q3 0 5 2l8 10q7 1 7 7v9q0 3-3 3H6q-3 0-3-3z', 'blue', 'M19 29l7-8h6v8zM36 29v-8h6l6 8z'),
    suv: () => L('M17 9h24', 'gray2', 4) + car('M4 45V29q0-3 3-4l4-10q1-3 5-3h26q3 0 5 3l8 11q6 2 6 8v11q0 3-3 3H7q-3 0-3-3z', 'purple', 'M14 25l3-9h13v9zM34 25v-9h9l7 9z'),
    sport: () => car('M2 45v-7q1-5 10-7l12-2 8-7q3-2 7-2h6q4 0 7 4l4 7q6 1 7 5v9q0 3-3 3H5q-3 0-3-3z', 'red', 'M28 30l7-7h9l5 7z') + L('M5 30h11', INK, 4),
    hyper: () => car('M2 45v-6l14-7 13-10q3-2 6-2h9q4 0 6 4l5 9q7 2 7 6v6q0 3-3 3H5q-3 0-3-3z', 'gold', 'M27 31l9-8h9l4 8z') + L('M3 26h14M6 26l5 9', INK, 4) + L('M16 40h24', 'purple', 3),

    /* finanças */
    coin: () => coin(32, 32, 26) + shine('M16 27a18 18 0 0 1 11-12'),
    cash: () => R(8, 12, 50, 28, 'green2', 5) + R(5, 22, 50, 30, 'green', 5) + O(30, 37, 9, 'cream') + L('M30 32v10M27 35h5', INK, 2) + O(13, 37, 2.5, 'green2', flat) + O(47, 37, 2.5, 'green2', flat),
    moneybag: () => P('M24 17l-6-11q8-3 14 1 6-4 14-1l-6 11z', 'gold2') + P('M23 19h18q17 14 16 29-1 12-25 12T7 48q-1-15 16-29z', 'gold') + R(21, 15, 22, 7, 'purple', 3) + O(32, 41, 11, 'gold2') + L('M32 34v14M28 38h7q3 3 0 4h-6q-3 2 0 4h7', 'cream', 2.5),
    stack: () => [50, 42, 34].map(y => R(8, y, 30, 9, 'gold', 4.5)).join('') + [50, 42, 34, 26, 18].map(y => R(28, y, 30, 9, 'gold', 4.5)).join('') + shine('M34 22h8'),
    chest: () => P('M8 28q0-17 24-17t24 17z', 'brown') + coin(20, 27, 8) + coin(33, 23, 9) + coin(45, 28, 7) + R(8, 30, 48, 27, 'brown2', 4) + R(8, 30, 48, 7, 'gold') + R(27, 33, 10, 13, 'gold', 3) + O(32, 39, 2, INK, flat),
    diamond: () => P('M6 24l12-14h28l12 14-26 33z', 'blue') + L('M6 24h52M18 10l7 14 7-14 7 14 7-14M25 24l7 33 7-33', INK, 2) + shine('M14 22l7-8'),
    bank: () => P('M5 22L32 6l27 16v5H5z', 'purple') + R(9, 27, 46, 24, 'cream') + [14, 28, 42].map(x => R(x, 29, 8, 20, 'white')).join('') + R(5, 50, 54, 9, 'purple2') + coin(32, 18, 6),
    card: () => R(5, 14, 54, 36, 'blue', 7) + R(5, 22, 54, 8, INK, 0) + R(12, 37, 12, 7, 'gold', 2) + L('M32 41h18', 'white'),
    receipt: () => P('M14 6h36v52l-6-4-6 4-6-4-6 4-6-4-6 4z', 'white') + L('M22 18h20M22 27h20M22 36h12', 'gray2') + coin(44, 44, 9),
    shield: () => P('M32 5l23 8v17q-2 20-23 30Q11 50 9 30V13z', 'blue') + P('M32 12l16 6v12q-2 14-16 22z', 'blue2', flat) + L('M22 32l7 8 14-15', 'white', 5),
    fund: () => R(7, 26, 28, 33, 'orange') + windows(12, 32, 2, 3, 11, 9) + R(35, 14, 22, 45, 'purple') + windows(39, 20, 2, 4, 9, 9, 5, 5) + coin(16, 16, 10),
    chart: () => R(6, 8, 52, 48, 'white', 7) + R(13, 36, 8, 14, 'blue') + R(27, 28, 8, 22, 'purple') + R(41, 18, 8, 32, 'green') + L('M12 27l14-10 8 5 18-14', 'gold2', 4),

    /* gerais */
    people: () => P('M4 56q0-18 17-18t17 18z', 'purple') + P('M28 58q0-20 16-20t16 20z', 'green') + O(21, 24, 11, 'skin') + P('M10 23q0-13 12-12t11 11q-9 0-13-6-3 6-10 7z', 'brown2') + O(44, 23, 11, '#c98c62') + P('M33 22q1-14 13-12t9 14q-6-2-9-8-4 6-13 6z', INK),
    trophy: () => L('M17 14H7q0 17 15 18M47 14h10q0 17-15 18', 'gold2', 5) + P('M16 7h32v17q0 17-16 17T16 24z', 'gold') + R(28, 40, 8, 10, 'gold2') + R(18, 49, 28, 10, 'purple', 3) + P('M32 13l3 7 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z', 'white'),
    medal: () => P('M16 4h13l8 24H24z', 'blue') + P('M48 4H35l-8 24h13z', 'red') + O(32, 42, 18, 'gold') + O(32, 42, 11, 'gold2') + P('M32 34l3 6 6 1-4 4 1 6-6-3-6 3 1-6-4-4 6-1z', 'white'),
    network: () => L('M32 18L14 46h36L32 18', 'gray2', 4) + O(32, 16, 11, 'green') + O(14, 46, 11, 'blue') + O(50, 46, 11, 'purple') + coin(32, 36, 7),
    crown: () => P('M7 48L4 16l16 14 12-21 12 21 16-14-3 32z', 'gold') + R(7, 46, 50, 10, 'gold2', 3) + O(32, 36, 5, 'red') + O(17, 40, 3, 'blue') + O(47, 40, 3, 'green'),
    rocket: () => P('M24 46q-2 12 8 16 10-4 8-16z', 'orange') + P('M20 32L8 50l14-4zM44 32l12 18-14-4z', 'red') + P('M32 3q18 18 10 45H22Q14 21 32 3z', 'white') + O(32, 24, 8, 'blue') + R(23, 44, 18, 6, 'red'),
    gear: () => P('M27 4h10l2 8 6 3 8-4 7 7-4 8 3 6 8 2v10l-8 2-3 6 4 8-7 7-8-4-6 3-2 8H27l-2-8-6-3-8 4-7-7 4-8-3-6-8-2V34l8-2 3-6-4-8 7-7 8 4 6-3z', 'gray', 'transform="translate(3 0) scale(.9)"') + O(32, 35, 9, 'purple'),
    bolt: () => P('M36 3L10 37h17l-5 24 32-37H36l8-21z', 'gold') + shine('M34 10L19 31'),
    star: () => P('M32 4l8 18 20 2-15 14 4 20-17-10-17 10 4-20L4 24l20-2z', 'gold'),
    starOff: () => P('M32 4l8 18 20 2-15 14 4 20-17-10-17 10 4-20L4 24l20-2z', 'gray'),
    lock: () => L('M20 30v-9a12 12 0 0 1 24 0v9', 'gray2', 7) + R(11, 27, 42, 32, 'gold', 8) + O(32, 40, 5, INK, flat) + R(30, 42, 4, 9, INK, 1),
    check: () => O(32, 32, 26, 'green') + L('M19 33l9 10 18-20', 'white', 7),
    bulb: () => P('M32 5a20 20 0 0 1 11 37v6H21v-6A20 20 0 0 1 32 5z', 'gold') + R(22, 48, 20, 11, 'gray', 4) + shine('M20 24a13 13 0 0 1 9-11'),
    warn: () => P('M32 6l28 50H4z', 'gold') + L('M32 24v15', INK, 6) + O(32, 48, 3.5, INK, flat),
    calendar: () => R(8, 12, 48, 46, 'white', 8) + P('M8 26v-6q0-8 8-8h32q8 0 8 8v6z', 'red') + L('M20 6v12M44 6v12', INK, 5) + R(17, 33, 9, 8, 'blue') + R(32, 33, 9, 8, 'purple') + R(17, 45, 9, 7, 'green'),
    pause: () => R(17, 12, 11, 40, 'white', 4) + R(36, 12, 11, 40, 'white', 4),
    save: () => R(8, 8, 48, 48, 'blue', 8) + R(19, 8, 26, 18, 'gray') + R(16, 34, 32, 22, 'white') + L('M22 43h20M22 50h14', 'gray2'),
    back: () => L('M40 12L20 32l20 20', 'white', 9),
    next: () => L('M24 12l20 20-20 20', 'gray2', 9)
  };

  const wrap = (inner, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${inner}</g></svg>`;
  const icon = (name, cls) => wrap((icons[name] || icons.coin)(), cls);

  /* Retrato gerado a partir do nome, para cada funcionário ter um rosto próprio. */
  function avatar(name) {
    const n = [...String(name)].reduce((t, ch) => (t * 31 + ch.charCodeAt(0)) >>> 0, 7);
    const of = (list, shift) => list[(n >>> shift) % list.length];
    const skin = of(['#ffd2a8', '#eeb07c', '#c98c62', '#8f5a3c'], 0), hair = of([INK, '#7a4424', '#d98a2b', '#3d2b24', '#b23a48'], 3);
    const shirt = of(['blue', 'green', 'purple', 'red', 'orange'], 6);
    const style = of([
      'M16 28q-1-21 17-21t15 19q-10 0-16-9-5 10-16 11z',
      'M14 40q-6-34 18-34t18 34l-7-2q4-16-5-22-7 9-18 9v13z',
      'M17 27q-6-8 2-12-1-9 11-9 6-5 12 2 10 1 6 11 4 6-1 9-3-9-15-10-12 1-15 9z'
    ], 9);
    return wrap(P('M8 62q0-20 24-20t24 20z', shirt) + O(32, 28, 16, skin) + P(style, hair) + O(26, 30, 2, INK, flat) + O(38, 30, 2, INK, flat) + L('M26 37q6 5 12 0', INK, 2.2), 'avatar');
  }

  /* Cenários do topo de cada área, montados com as mesmas ilustrações. */
  const SCENES = {
    home: { sky: ['#6c5cff', '#46c8ff'], items: [['apartment', 6, 40, 62], ['tower', 55, 18, 86], ['store', 132, 60, 46], ['chest', 232, 50, 66], ['stack', 292, 58, 54], ['coin', 38, 14, 22], ['coin', 318, 20, 18]] },
    work: { sky: ['#ff8a5c', '#ffd36b'], items: [['office', 8, 34, 72], ['laptop', 196, 50, 68], ['briefcase', 268, 48, 70], ['cap', 112, 62, 46], ['coin', 40, 12, 22], ['star', 320, 14, 22]] },
    business: { sky: ['#14b8a6', '#8ae8a0'], items: [['shop', 2, 38, 74], ['garage', 68, 46, 66], ['hotel', 176, 24, 88], ['dealer', 262, 40, 74], ['cash', 132, 72, 40], ['coin', 40, 14, 22]] },
    wealth: { sky: ['#5b3fd6', '#c06cf0'], items: [['mansion', 4, 38, 76], ['sport', 78, 56, 68], ['vault', 244, 36, 78], ['diamond', 198, 68, 40], ['moneybag', 310, 68, 44], ['coin', 40, 12, 20]] },
    more: { sky: ['#2563eb', '#8b7bff'], items: [['trophy', 14, 40, 70], ['medal', 84, 58, 48], ['chart', 216, 52, 60], ['gear', 280, 44, 68], ['crown', 164, 66, 44], ['star', 300, 14, 20], ['star', 52, 14, 18]] }
  };
  function scene(name) {
    const s = SCENES[name];
    const items = s.items.map(([n, x0, y0, s0]) => {
      /* no centro fica o título: ali os desenhos começam mais abaixo */
      const middle = x0 + s0 > 90 && x0 < 270;
      const size = middle ? Math.min(s0, y0 + s0 - 44) : s0, x = x0 + (s0 - size) / 2, y = y0 + s0 - size;
      return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 64 64" overflow="visible"><g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${icons[n]()}</g></svg>`;
    }).join('');
    return `<svg class="scene" viewBox="0 0 360 126" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs><linearGradient id="sky-${name}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.sky[0]}"/><stop offset="1" stop-color="${s.sky[1]}"/></linearGradient></defs>
      <rect width="360" height="126" fill="url(#sky-${name})"/>
      <g fill="#fff" opacity=".35"><path d="M40 30a11 11 0 0 1 21-4 9 9 0 0 1 12 9H38z"/><path d="M262 24a9 9 0 0 1 17-3 8 8 0 0 1 11 8h-30z"/></g>
      <path d="M0 96V74h24V60h22v22h30V68h20v16h40V56h18V46h16v38h34V64h26v18h30V54h24v24h28V66h24v18h24v42H0z" fill="#2b1854" opacity=".2"/>
      <path d="M0 108q70-18 150-4t210-4v26H0z" fill="#2fb866"/><path d="M0 117q90-12 180 0t180-3v12H0z" fill="#1f8f4e"/>
      ${items}</svg>`;
  }

  /* Léo, o guia do tutorial. As animações ficam no CSS. */
  function guide(mood = 'happy') {
    const line = d => `<path d="${d}" fill="none"/>`;
    const eye = x => `<circle cx="${x}" cy="47" r="3.4" fill="${INK}" stroke="none"/><circle cx="${x + 1.2}" cy="45.8" r="1.1" fill="#fff" stroke="none"/>`;
    const eyes = mood === 'excited' ? line('M34 49q5-8 10 0') + line('M56 49q5-8 10 0') : eye(39) + eye(61);
    const mouth = mood === 'excited' ? P('M38 57q12 18 24 0z', 'red2') : mood === 'think' ? line('M43 62q8-4 15 0') : line('M39 58q11 11 22 0');
    const brows = mood === 'think' ? line('M33 39l11 1') + line('M56 36l11-3') : line('M33 39q5-4 11-1') + line('M56 38q6-3 11 1');
    return `<svg class="guide ${mood}" viewBox="0 0 100 112" role="img" aria-label="Léo, seu guia"><g stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <g class="g-body">${P('M17 112q0-30 22-36h22q22 6 22 36z', 'blue2')}${P('M38 77l12 15 12-15-5-4H43z', 'white')}${P('M46 87h8l4 18-8 8-8-8z', 'green')}</g>
      <g class="g-arm">${P('M76 92q12-2 12-18l10 1q1 24-18 30z', 'blue2')}${O(93, 69, 8, 'skin')}</g>
      <g class="g-head">${O(22, 48, 6, 'skin')}${O(78, 48, 6, 'skin')}${O(50, 45, 30, 'skin')}${P('M20 44q-4-34 30-34 36 0 31 36-8-4-11-18-14 14-47 11z', 'brown2')}${P('M42 12q8-13 24-7-10 2-11 9z', 'brown2')}
        ${brows}<g class="g-eyes">${eyes}</g>${mouth}<circle cx="31" cy="57" r="4" fill="${C.red}" opacity=".45" stroke="none"/><circle cx="69" cy="57" r="4" fill="${C.red}" opacity=".45" stroke="none"/></g>
    </g></svg>`;
  }

  return { icon, avatar, scene, guide };
})();
