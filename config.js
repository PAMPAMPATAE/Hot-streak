export const LANE_COUNT = 4;
export const STAR_SPACES = [3, 6, 8];
export const FINISH_LINE = 10;

export const BOT_NAMES = [
  'บอทสายคำนวณ 🤖',
  'บอทจอมป่วน 😈',
  'บอทดวงเฮง 🍀',
  'บอทสายซิ่ง 🏎️',
  'บอทจอมวางแผน 🧠',
  'บอทสายเสี่ยง 🔥',
  'บอทตัวตึง ⚡'
];

export const MASCOTS = [
  { id: 'pig', name: 'หมู', emoji: '🐷', bodyIcon: '🐽🐷', startPos: 0, startLane: 0, swerveDir: 'right', color: 'from-pink-400 to-rose-500', labelColor: 'text-pink-300', badgeBg: 'bg-pink-500/15 text-pink-200 border-pink-500/40' },
  { id: 'dog', name: 'หมา', emoji: '🐶', bodyIcon: '🦴🐶', startPos: 0, startLane: 1, swerveDir: 'right', color: 'from-emerald-400 to-green-600', labelColor: 'text-emerald-300', badgeBg: 'bg-emerald-500/15 text-emerald-200 border-emerald-500/40' },
  { id: 'cat', name: 'แมว', emoji: '🐱', bodyIcon: '🐾🐱', startPos: 0, startLane: 2, swerveDir: 'left', color: 'from-sky-400 to-blue-600', labelColor: 'text-sky-300', badgeBg: 'bg-sky-500/15 text-sky-200 border-sky-500/40' },
  { id: 'chicken', name: 'ไก่', emoji: '🐔', bodyIcon: '🪶🐔', startPos: 0, startLane: 3, swerveDir: 'left', color: 'from-yellow-300 to-amber-500', labelColor: 'text-yellow-300', badgeBg: 'bg-yellow-500/15 text-yellow-200 border-yellow-500/40' }
];

export const SIDE_BET_DEFINITIONS = [
  { id: 'sb_bottom2_pig', title: 'หมู เข้า 2 อันดับสุดท้ายหรือไม่?', desc: 'เงื่อนไขจริงเมื่อจบแข่ง หมูอยู่อันดับที่ 3 หรือ 4 (หรือ DQ)' },
  { id: 'sb_bottom2_chicken', title: 'ไก่ เข้า 2 อันดับสุดท้ายหรือไม่?', desc: 'เงื่อนไขจริงเมื่อจบแข่ง ไก่อยู่อันดับที่ 3 หรือ 4 (หรือ DQ)' },
  { id: 'sb_bottom2_dog', title: 'หมา เข้า 2 อันดับสุดท้ายหรือไม่?', desc: 'เงื่อนไขจริงเมื่อจบแข่ง หมาอยู่อันดับที่ 3 หรือ 4 (หรือ DQ)' },
  { id: 'sb_bottom2_cat', title: 'แมว เข้า 2 อันดับสุดท้ายหรือไม่?', desc: 'เงื่อนไขจริงเมื่อจบแข่ง แมวอยู่อันดับที่ 3 หรือ 4 (หรือ DQ)' },
  { id: 'sb_two_fallen', title: 'มีมาสคอตล้มพร้อมกัน >= 2 ตัวหรือไม่?', desc: 'พลิกเป็น YES ทันทีหากมีตัวละครล้มอยู่พร้อมกันอย่างน้อย 2 ตัว' },
  { id: 'sb_two_before_finish', title: 'มีตัวอยู่ช่องก่อนเส้นชัย (ช่อง 9) >= 2 ตัวหรือไม่?', desc: 'พลิกเป็น YES ทันทีหากมีมาสคอตอยู่ช่องที่ 9 พร้อมกันอย่างน้อย 2 ตัว' },
  { id: 'sb_any_dq', title: 'มีมาสคอตถูกตัดสิทธิ์ (DQ) >= 1 ตัวหรือไม่?', desc: 'พลิกเป็น YES ทันทีหากมีมาสคอตตกขอบสนามจนถูกตัดสิทธิ์' },
  { id: 'sb_final_stretch_move', title: 'มีตัวขยับเข้า/ออกโซนท้ายสนาม (ช่อง 8–9) หรือไม่?', desc: 'พลิกเป็น YES ทันทีหากมีการขยับเข้าหรือออกจากช่อง 8 หรือ 9' },
  { id: 'sb_empty_final_on_win', title: 'ตอนเข้าที่ 1 โซนท้ายสนาม (ช่อง 8–9) ว่างหรือไม่?', desc: 'เงื่อนไขจริงเมื่อมีผู้เข้าที่ 1 แล้วไม่มีตัวอื่นอยู่ช่อง 8 หรือ 9' },
  { id: 'sb_out_of_bounds', title: 'มีมาสคอตออกนอกขอบสนาม (DQ) หรือไม่?', desc: 'พลิกเป็น YES ทันทีหากมีตัวละครหลุดออกนอกขอบสนาม (ต่ำกว่าช่อง 0)' },
  { id: 'sb_two_same_space', title: 'มีมาสคอต 2 ตัวหยุดอยู่ช่องเดียวกันพร้อมกันหรือไม่?', desc: 'พลิกเป็น YES ทันทีหากมี 2 ตัวหยุดอยู่ช่องเดียวกันในเวลาเดียวกัน' },
  { id: 'sb_knocked_out', title: 'มีมาสคอตถูกน็อกเอาต์ (ล้มซ้ำตอนล้มอยู่) หรือไม่?', desc: 'พลิกเป็น YES ทันทีหากตัวที่ล้มอยู่ถูกเอฟเฟกต์ล้มซ้ำ' }
];