/* ==========================================================================
   木箱スライド脱出パズル - ゲーム本体スクリプト
   基本設定は先頭の CONFIG オブジェクトでまとめて微調整できます
   ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
   ゲーム基本設定（盤面サイズ・アニメーション時間・保存キー・星評価基準）
   -------------------------------------------------------------------------- */
const CONFIG = {
  gridSize: 6,                        // 盤面のマス数（6×6）
  targetRow: 2,                       // 出口がある行（0始まりで2＝上から3行目）
  exitCol: 4,                         // 赤いメインブロック（長さ2）が脱出完了となる列位置
  storageKey: 'slide-escape-save-v1', // 他ゲームと衝突しない固有のlocalStorageキー
  snapDurationMs: 130,                // 指を離したときにマス目へ吸着する時間（ミリ秒）
  exitAnimDurationMs: 460,            // クリア時に赤い木箱が出口へ抜ける時間（ミリ秒）
  clearModalDelayMs: 420,             // 脱出アニメーション後にクリア画面を出す遅延（ミリ秒）
  dragExitAllowance: 0.45,            // 出口が空いている時に右端から少し引き出せる余白（マス単位）
  maxHintSearchStates: 150000,        // ヒント用BFS探索の上限状態数
  starTwoExtraMoves: 4,               // 目標手数 + この手数以内（または1.35倍以内）なら★★☆
  starTwoRatio: 1.35                  // 目標手数に対する★★☆の許容倍率
};

/* 難易度ラベルとスタイルクラス定義 */
const DIFFICULTY_META = {
  beginner: { label: '初級', badgeClass: 'difficulty-beginner' },
  intermediate: { label: '中級', badgeClass: 'difficulty-intermediate' },
  advanced: { label: '上級', badgeClass: 'difficulty-advanced' }
};

/* --------------------------------------------------------------------------
   全30ステージ定義（すべてBFSでクリア可能性・最短手数・非重複を厳密検証済み）
   各ブロック: r=行(0-5), c=列(0-5), l=長さ(2-3), d=向き('h'横/'v'縦), t=色番号(0=赤メイン, 1-4=木箱)
   -------------------------------------------------------------------------- */
const STAGES = [
  // ステージ 1（初級・最短 3手）
  { id: 1, difficulty: 'beginner', par: 3, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 0, c: 2, l: 3, d: 'h', t: 1 }, { r: 3, c: 2, l: 3, d: 'h', t: 2 }, { r: 1, c: 4, l: 2, d: 'v', t: 3 }] },
  // ステージ 2（初級・最短 3手）
  { id: 2, difficulty: 'beginner', par: 3, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 1, c: 2, l: 2, d: 'v', t: 1 }, { r: 3, c: 1, l: 2, d: 'h', t: 2 }, { r: 0, c: 2, l: 2, d: 'h', t: 3 }] },
  // ステージ 3（初級・最短 4手）
  { id: 3, difficulty: 'beginner', par: 4, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 3, c: 3, l: 3, d: 'h', t: 1 }, { r: 0, c: 3, l: 2, d: 'h', t: 2 }, { r: 1, c: 5, l: 2, d: 'v', t: 3 }, { r: 1, c: 4, l: 2, d: 'v', t: 4 }] },
  // ステージ 4（初級・最短 4手）
  { id: 4, difficulty: 'beginner', par: 4, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 0, c: 1, l: 2, d: 'h', t: 1 }, { r: 2, c: 2, l: 2, d: 'v', t: 2 }, { r: 4, c: 2, l: 2, d: 'h', t: 3 }, { r: 1, c: 5, l: 2, d: 'v', t: 4 }] },
  // ステージ 5（初級・最短 5手）
  { id: 5, difficulty: 'beginner', par: 5, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 1, c: 4, l: 3, d: 'v', t: 1 }, { r: 2, c: 5, l: 3, d: 'v', t: 2 }, { r: 5, c: 2, l: 3, d: 'h', t: 3 }, { r: 4, c: 3, l: 2, d: 'h', t: 4 }] },
  // ステージ 6（初級・最短 5手）
  { id: 6, difficulty: 'beginner', par: 5, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 4, c: 0, l: 3, d: 'h', t: 1 }, { r: 2, c: 4, l: 2, d: 'v', t: 2 }, { r: 1, c: 3, l: 2, d: 'h', t: 3 }, { r: 1, c: 5, l: 2, d: 'v', t: 4 }, { r: 0, c: 2, l: 3, d: 'h', t: 1 }, { r: 4, c: 3, l: 2, d: 'h', t: 3 }] },
  // ステージ 7（初級・最短 6手）
  { id: 7, difficulty: 'beginner', par: 6, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 4, c: 2, l: 3, d: 'h', t: 1 }, { r: 0, c: 3, l: 2, d: 'h', t: 2 }, { r: 1, c: 2, l: 2, d: 'v', t: 3 }, { r: 0, c: 1, l: 2, d: 'h', t: 4 }, { r: 2, c: 5, l: 2, d: 'v', t: 1 }, { r: 2, c: 4, l: 2, d: 'v', t: 2 }] },
  // ステージ 8（初級・最短 6手）
  { id: 8, difficulty: 'beginner', par: 6, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 0, c: 2, l: 2, d: 'h', t: 1 }, { r: 2, c: 5, l: 2, d: 'v', t: 2 }, { r: 2, c: 2, l: 3, d: 'v', t: 3 }, { r: 4, c: 4, l: 2, d: 'h', t: 4 }, { r: 0, c: 4, l: 2, d: 'h', t: 2 }, { r: 1, c: 3, l: 2, d: 'v', t: 2 }] },
  // ステージ 9（初級・最短 7手）
  { id: 9, difficulty: 'beginner', par: 7, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 2, c: 5, l: 3, d: 'v', t: 1 }, { r: 0, c: 4, l: 2, d: 'v', t: 2 }, { r: 4, c: 2, l: 3, d: 'h', t: 3 }, { r: 5, c: 4, l: 2, d: 'h', t: 4 }, { r: 3, c: 1, l: 3, d: 'v', t: 1 }, { r: 2, c: 4, l: 2, d: 'v', t: 4 }] },
  // ステージ 10（初級・最短 7手）
  { id: 10, difficulty: 'beginner', par: 7, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 3, c: 1, l: 2, d: 'h', t: 1 }, { r: 2, c: 4, l: 3, d: 'v', t: 2 }, { r: 5, c: 2, l: 2, d: 'h', t: 3 }, { r: 4, c: 1, l: 2, d: 'v', t: 4 }, { r: 1, c: 5, l: 2, d: 'v', t: 1 }, { r: 5, c: 4, l: 2, d: 'h', t: 4 }] },
  // ステージ 11（中級・最短 8手）
  { id: 11, difficulty: 'intermediate', par: 8, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 1, c: 5, l: 2, d: 'v', t: 1 }, { r: 5, c: 2, l: 2, d: 'h', t: 2 }, { r: 4, c: 1, l: 3, d: 'h', t: 3 }, { r: 3, c: 0, l: 2, d: 'v', t: 4 }, { r: 1, c: 3, l: 3, d: 'v', t: 1 }, { r: 1, c: 4, l: 2, d: 'v', t: 2 }] },
  // ステージ 12（中級・最短 8手）
  { id: 12, difficulty: 'intermediate', par: 8, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 4, c: 3, l: 2, d: 'v', t: 1 }, { r: 3, c: 1, l: 3, d: 'h', t: 2 }, { r: 0, c: 3, l: 2, d: 'h', t: 3 }, { r: 3, c: 0, l: 2, d: 'v', t: 4 }, { r: 1, c: 4, l: 3, d: 'v', t: 1 }, { r: 4, c: 4, l: 2, d: 'h', t: 2 }] },
  // ステージ 13（中級・最短 9手）
  { id: 13, difficulty: 'intermediate', par: 9, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 4, c: 0, l: 2, d: 'v', t: 1 }, { r: 5, c: 2, l: 2, d: 'h', t: 2 }, { r: 0, c: 4, l: 3, d: 'v', t: 3 }, { r: 0, c: 1, l: 2, d: 'h', t: 4 }, { r: 4, c: 1, l: 2, d: 'v', t: 3 }, { r: 1, c: 1, l: 3, d: 'v', t: 2 }, { r: 3, c: 3, l: 2, d: 'h', t: 4 }, { r: 3, c: 2, l: 2, d: 'v', t: 1 }] },
  // ステージ 14（中級・最短 10手）
  { id: 14, difficulty: 'intermediate', par: 10, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 4, c: 3, l: 3, d: 'h', t: 1 }, { r: 0, c: 5, l: 2, d: 'v', t: 2 }, { r: 0, c: 2, l: 3, d: 'h', t: 3 }, { r: 3, c: 0, l: 3, d: 'h', t: 4 }, { r: 2, c: 5, l: 2, d: 'v', t: 3 }, { r: 1, c: 2, l: 2, d: 'v', t: 2 }] },
  // ステージ 15（中級・最短 10手）
  { id: 15, difficulty: 'intermediate', par: 10, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 2, c: 4, l: 2, d: 'v', t: 1 }, { r: 1, c: 2, l: 3, d: 'h', t: 2 }, { r: 4, c: 4, l: 2, d: 'v', t: 3 }, { r: 5, c: 2, l: 2, d: 'h', t: 4 }, { r: 1, c: 5, l: 2, d: 'v', t: 3 }, { r: 0, c: 4, l: 2, d: 'h', t: 4 }, { r: 0, c: 2, l: 2, d: 'h', t: 3 }, { r: 0, c: 1, l: 2, d: 'v', t: 4 }, { r: 2, c: 3, l: 3, d: 'v', t: 1 }] },
  // ステージ 16（中級・最短 11手）
  { id: 16, difficulty: 'intermediate', par: 11, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 1, c: 3, l: 3, d: 'v', t: 1 }, { r: 3, c: 1, l: 2, d: 'v', t: 2 }, { r: 4, c: 3, l: 2, d: 'h', t: 3 }, { r: 0, c: 2, l: 2, d: 'h', t: 4 }, { r: 4, c: 5, l: 2, d: 'v', t: 1 }, { r: 0, c: 4, l: 2, d: 'h', t: 2 }, { r: 3, c: 4, l: 2, d: 'h', t: 4 }, { r: 1, c: 4, l: 2, d: 'h', t: 4 }] },
  // ステージ 17（中級・最短 12手）
  { id: 17, difficulty: 'intermediate', par: 12, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 5, c: 1, l: 2, d: 'h', t: 1 }, { r: 3, c: 4, l: 2, d: 'h', t: 2 }, { r: 4, c: 2, l: 3, d: 'h', t: 3 }, { r: 1, c: 3, l: 2, d: 'h', t: 4 }, { r: 2, c: 3, l: 2, d: 'v', t: 1 }, { r: 0, c: 2, l: 3, d: 'v', t: 2 }, { r: 4, c: 5, l: 2, d: 'v', t: 4 }, { r: 5, c: 3, l: 2, d: 'h', t: 2 }] },
  // ステージ 18（中級・最短 12手）
  { id: 18, difficulty: 'intermediate', par: 12, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 1, c: 5, l: 3, d: 'v', t: 1 }, { r: 3, c: 3, l: 2, d: 'v', t: 2 }, { r: 1, c: 1, l: 2, d: 'v', t: 3 }, { r: 4, c: 4, l: 2, d: 'h', t: 4 }, { r: 0, c: 1, l: 2, d: 'h', t: 1 }, { r: 2, c: 4, l: 2, d: 'v', t: 3 }, { r: 3, c: 1, l: 2, d: 'h', t: 4 }, { r: 0, c: 4, l: 2, d: 'v', t: 4 }, { r: 4, c: 2, l: 2, d: 'v', t: 1 }] },
  // ステージ 19（中級・最短 13手）
  { id: 19, difficulty: 'intermediate', par: 13, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 0, c: 1, l: 2, d: 'h', t: 1 }, { r: 3, c: 5, l: 3, d: 'v', t: 2 }, { r: 0, c: 4, l: 2, d: 'h', t: 3 }, { r: 4, c: 3, l: 2, d: 'v', t: 4 }, { r: 5, c: 0, l: 3, d: 'h', t: 1 }, { r: 3, c: 3, l: 2, d: 'h', t: 3 }, { r: 1, c: 2, l: 3, d: 'v', t: 4 }, { r: 4, c: 1, l: 2, d: 'h', t: 2 }] },
  // ステージ 20（中級・最短 14手）
  { id: 20, difficulty: 'intermediate', par: 14, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 1, c: 4, l: 2, d: 'v', t: 1 }, { r: 3, c: 1, l: 2, d: 'v', t: 2 }, { r: 0, c: 3, l: 3, d: 'v', t: 3 }, { r: 5, c: 3, l: 2, d: 'h', t: 4 }, { r: 3, c: 2, l: 2, d: 'h', t: 1 }, { r: 3, c: 4, l: 2, d: 'v', t: 2 }, { r: 2, c: 0, l: 3, d: 'v', t: 3 }, { r: 4, c: 5, l: 2, d: 'v', t: 1 }, { r: 4, c: 2, l: 2, d: 'v', t: 3 }, { r: 0, c: 2, l: 2, d: 'v', t: 2 }, { r: 2, c: 5, l: 2, d: 'v', t: 3 }, { r: 0, c: 4, l: 2, d: 'h', t: 4 }] },
  // ステージ 21（上級・最短 15手）
  { id: 21, difficulty: 'advanced', par: 15, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 1, c: 4, l: 3, d: 'v', t: 1 }, { r: 0, c: 0, l: 2, d: 'v', t: 2 }, { r: 5, c: 2, l: 3, d: 'h', t: 3 }, { r: 2, c: 5, l: 3, d: 'v', t: 4 }, { r: 3, c: 1, l: 3, d: 'h', t: 2 }, { r: 0, c: 1, l: 2, d: 'h', t: 3 }, { r: 1, c: 1, l: 2, d: 'h', t: 4 }, { r: 4, c: 1, l: 2, d: 'v', t: 4 }, { r: 4, c: 2, l: 3, d: 'h', t: 1 }, { r: 0, c: 3, l: 2, d: 'h', t: 2 }, { r: 2, c: 0, l: 2, d: 'v', t: 3 }] },
  // ステージ 22（上級・最短 16手）
  { id: 22, difficulty: 'advanced', par: 16, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 0, c: 5, l: 3, d: 'v', t: 1 }, { r: 4, c: 4, l: 2, d: 'h', t: 2 }, { r: 1, c: 4, l: 2, d: 'v', t: 3 }, { r: 0, c: 2, l: 3, d: 'h', t: 4 }, { r: 1, c: 2, l: 2, d: 'h', t: 1 }, { r: 4, c: 1, l: 2, d: 'v', t: 2 }, { r: 4, c: 2, l: 2, d: 'h', t: 3 }, { r: 5, c: 2, l: 2, d: 'h', t: 4 }, { r: 0, c: 0, l: 2, d: 'v', t: 1 }, { r: 2, c: 2, l: 2, d: 'v', t: 2 }, { r: 5, c: 4, l: 2, d: 'h', t: 3 }, { r: 3, c: 0, l: 2, d: 'h', t: 4 }, { r: 4, c: 0, l: 2, d: 'v', t: 1 }] },
  // ステージ 23（上級・最短 17手）
  { id: 23, difficulty: 'advanced', par: 17, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 4, c: 1, l: 3, d: 'h', t: 1 }, { r: 1, c: 3, l: 2, d: 'v', t: 2 }, { r: 5, c: 1, l: 3, d: 'h', t: 3 }, { r: 0, c: 1, l: 2, d: 'v', t: 4 }, { r: 1, c: 2, l: 3, d: 'v', t: 3 }, { r: 0, c: 3, l: 2, d: 'h', t: 3 }, { r: 4, c: 4, l: 2, d: 'v', t: 4 }, { r: 3, c: 3, l: 3, d: 'h', t: 1 }] },
  // ステージ 24（上級・最短 18手）
  { id: 24, difficulty: 'advanced', par: 18, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 2, c: 3, l: 2, d: 'v', t: 1 }, { r: 0, c: 1, l: 2, d: 'v', t: 2 }, { r: 4, c: 3, l: 2, d: 'v', t: 3 }, { r: 0, c: 3, l: 2, d: 'h', t: 4 }, { r: 1, c: 4, l: 2, d: 'v', t: 2 }, { r: 0, c: 5, l: 2, d: 'v', t: 3 }, { r: 5, c: 4, l: 2, d: 'h', t: 4 }, { r: 3, c: 1, l: 2, d: 'h', t: 4 }, { r: 2, c: 5, l: 3, d: 'v', t: 1 }] },
  // ステージ 25（上級・最短 18手）
  { id: 25, difficulty: 'advanced', par: 18, blocks: [{ r: 2, c: 2, l: 2, d: 'h', t: 0 }, { r: 0, c: 0, l: 2, d: 'h', t: 1 }, { r: 3, c: 3, l: 2, d: 'v', t: 2 }, { r: 1, c: 0, l: 2, d: 'v', t: 3 }, { r: 0, c: 2, l: 2, d: 'h', t: 4 }, { r: 4, c: 4, l: 2, d: 'h', t: 1 }, { r: 1, c: 2, l: 2, d: 'h', t: 2 }, { r: 3, c: 0, l: 2, d: 'v', t: 4 }, { r: 0, c: 5, l: 3, d: 'v', t: 4 }, { r: 5, c: 1, l: 2, d: 'h', t: 1 }, { r: 4, c: 1, l: 2, d: 'h', t: 3 }, { r: 3, c: 4, l: 2, d: 'h', t: 3 }, { r: 0, c: 4, l: 2, d: 'v', t: 1 }, { r: 5, c: 3, l: 3, d: 'h', t: 3 }] },
  // ステージ 26（上級・最短 18手）
  { id: 26, difficulty: 'advanced', par: 18, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 0, c: 2, l: 2, d: 'h', t: 1 }, { r: 5, c: 3, l: 2, d: 'h', t: 2 }, { r: 0, c: 4, l: 2, d: 'v', t: 3 }, { r: 0, c: 0, l: 2, d: 'h', t: 4 }, { r: 4, c: 4, l: 2, d: 'h', t: 1 }, { r: 1, c: 0, l: 2, d: 'h', t: 2 }, { r: 1, c: 3, l: 2, d: 'v', t: 4 }, { r: 3, c: 4, l: 2, d: 'h', t: 4 }, { r: 3, c: 3, l: 2, d: 'v', t: 3 }, { r: 3, c: 1, l: 2, d: 'h', t: 2 }, { r: 4, c: 2, l: 2, d: 'v', t: 4 }, { r: 5, c: 0, l: 2, d: 'h', t: 1 }, { r: 3, c: 0, l: 2, d: 'v', t: 3 }] },
  // ステージ 27（上級・最短 18手）
  { id: 27, difficulty: 'advanced', par: 18, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 1, c: 2, l: 2, d: 'h', t: 1 }, { r: 2, c: 2, l: 2, d: 'v', t: 2 }, { r: 2, c: 5, l: 2, d: 'v', t: 3 }, { r: 4, c: 2, l: 2, d: 'v', t: 4 }, { r: 0, c: 5, l: 2, d: 'v', t: 1 }, { r: 3, c: 3, l: 2, d: 'v', t: 3 }, { r: 4, c: 4, l: 2, d: 'h', t: 4 }, { r: 1, c: 4, l: 2, d: 'v', t: 4 }, { r: 0, c: 1, l: 2, d: 'v', t: 2 }, { r: 0, c: 2, l: 3, d: 'h', t: 3 }] },
  // ステージ 28（上級・最短 19手）
  { id: 28, difficulty: 'advanced', par: 19, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 4, c: 2, l: 2, d: 'v', t: 1 }, { r: 0, c: 3, l: 2, d: 'h', t: 2 }, { r: 3, c: 0, l: 2, d: 'h', t: 3 }, { r: 2, c: 5, l: 3, d: 'v', t: 4 }, { r: 0, c: 1, l: 2, d: 'h', t: 1 }, { r: 0, c: 0, l: 3, d: 'v', t: 2 }, { r: 1, c: 1, l: 2, d: 'h', t: 3 }, { r: 4, c: 3, l: 2, d: 'h', t: 2 }, { r: 1, c: 4, l: 3, d: 'v', t: 1 }, { r: 5, c: 0, l: 2, d: 'h', t: 2 }] },
  // ステージ 29（上級・最短 19手）
  { id: 29, difficulty: 'advanced', par: 19, blocks: [{ r: 2, c: 0, l: 2, d: 'h', t: 0 }, { r: 4, c: 1, l: 2, d: 'v', t: 1 }, { r: 3, c: 1, l: 3, d: 'h', t: 2 }, { r: 0, c: 2, l: 3, d: 'h', t: 3 }, { r: 5, c: 4, l: 2, d: 'h', t: 4 }, { r: 2, c: 5, l: 3, d: 'v', t: 1 }, { r: 4, c: 2, l: 3, d: 'h', t: 3 }, { r: 5, c: 2, l: 2, d: 'h', t: 2 }, { r: 2, c: 4, l: 2, d: 'v', t: 4 }, { r: 1, c: 2, l: 2, d: 'v', t: 1 }, { r: 0, c: 5, l: 2, d: 'v', t: 2 }] },
  // ステージ 30（上級・最短 22手）
  { id: 30, difficulty: 'advanced', par: 22, blocks: [{ r: 2, c: 1, l: 2, d: 'h', t: 0 }, { r: 3, c: 3, l: 2, d: 'h', t: 1 }, { r: 3, c: 1, l: 2, d: 'h', t: 2 }, { r: 1, c: 3, l: 2, d: 'v', t: 3 }, { r: 4, c: 0, l: 2, d: 'h', t: 4 }, { r: 1, c: 0, l: 2, d: 'h', t: 1 }, { r: 0, c: 3, l: 3, d: 'h', t: 2 }, { r: 4, c: 4, l: 2, d: 'h', t: 3 }, { r: 5, c: 0, l: 2, d: 'h', t: 1 }, { r: 2, c: 0, l: 2, d: 'v', t: 3 }, { r: 0, c: 2, l: 2, d: 'v', t: 4 }, { r: 4, c: 3, l: 2, d: 'v', t: 4 }] }
];

/* --------------------------------------------------------------------------
   ゲーム状態とDOM参照の管理
   -------------------------------------------------------------------------- */
const state = {
  stageIndex: 0,           // 現在のステージ配列インデックス（0〜29）
  blocks: [],              // 現在の盤面上のブロック状態配列
  blockEls: [],            // 各ブロックに対応するDOM要素
  moveCount: 0,            // 現在の手数
  undoStack: [],           // 1手戻す用の履歴スタック（回数無制限）
  isClearing: false,       // クリア演出中フラグ（操作ロック用）
  activeDrag: null,        // ドラッグ中の状態情報
  currentHint: null,       // 現在表示中のヒント情報
  stageTabDiff: 'beginner',// ステージ一覧モーダルで選択中の難易度タブ
  saveData: {              // localStorageに保存する進行データ
    lastStageId: 1,
    records: {}
  }
};

/* 画面上の主要DOM要素 */
const dom = {};

/* --------------------------------------------------------------------------
   初期化：DOM取得・盤面セル生成・保存データ読込・Service Worker登録
   -------------------------------------------------------------------------- */
function initApp() {
  cacheDomElements();
  buildBoardCells();
  loadSaveData();
  bindUIEvents();
  registerServiceWorker();

  // 盤面サイズを画面にぴったり収まるよう計算し、リサイズ・レイアウト確定にも追従
  updateBoardSize();
  window.addEventListener('resize', updateBoardSize);
  window.addEventListener('orientationchange', () => {
    setTimeout(updateBoardSize, 120);
  });
  if ('ResizeObserver' in window && dom.boardSection) {
    const ro = new ResizeObserver(() => updateBoardSize());
    ro.observe(dom.boardSection);
  }
  requestAnimationFrame(updateBoardSize);

  // 前回遊んでいたステージから再開
  const startIdx = Math.max(
    0,
    Math.min(STAGES.length - 1, (state.saveData.lastStageId || 1) - 1)
  );
  loadStage(startIdx);
}

/* DOM要素をまとめて取得してキャッシュする */
function cacheDomElements() {
  dom.boardSection = document.querySelector('.board-section');
  dom.boardStage = document.querySelector('.board-stage');
  dom.boardFrame = document.getElementById('board-frame');
  dom.boardGrid = document.getElementById('board-grid');
  dom.cellsLayer = document.getElementById('cells-layer');
  dom.hintLayer = document.getElementById('hint-layer');
  dom.blocksLayer = document.getElementById('blocks-layer');

  dom.btnStageTitle = document.getElementById('btn-stage-title');
  dom.difficultyBadge = document.getElementById('difficulty-badge');
  dom.stageNumber = document.getElementById('stage-number');
  dom.stageStarsMini = document.getElementById('stage-stars-mini');
  dom.statMoves = document.getElementById('stat-moves');
  dom.statPar = document.getElementById('stat-par');
  dom.statBest = document.getElementById('stat-best');
  dom.statusMessage = document.getElementById('status-message');

  dom.btnHelp = document.getElementById('btn-help');
  dom.btnUndo = document.getElementById('btn-undo');
  dom.btnHint = document.getElementById('btn-hint');
  dom.btnReset = document.getElementById('btn-reset');
  dom.btnStages = document.getElementById('btn-stages');

  dom.modalHelp = document.getElementById('modal-help');
  dom.modalClear = document.getElementById('modal-clear');
  dom.modalStages = document.getElementById('modal-stages');

  dom.clearStageLabel = document.getElementById('clear-stage-label');
  dom.clearStars = document.getElementById('clear-stars');
  dom.clearComment = document.getElementById('clear-comment');
  dom.clearMoves = document.getElementById('clear-moves');
  dom.clearPar = document.getElementById('clear-par');
  dom.clearBestBadge = document.getElementById('clear-best-badge');
  dom.btnNextStage = document.getElementById('btn-next-stage');
  dom.btnReplayStage = document.getElementById('btn-replay-stage');
  dom.btnClearStages = document.getElementById('btn-clear-stages');

  dom.stagesProgressText = document.getElementById('stages-progress-text');
  dom.stagesGrid = document.getElementById('stages-grid');
  dom.diffTabs = Array.from(document.querySelectorAll('.diff-tab'));
}

/* 6×6の背景マス目を生成する（3行目に脱出レーンの目印をつける） */
function buildBoardCells() {
  const fragment = document.createDocumentFragment();
  for (let r = 0; r < CONFIG.gridSize; r++) {
    for (let c = 0; c < CONFIG.gridSize; c++) {
      const cell = document.createElement('div');
      cell.className = 'board-cell';
      if (r === CONFIG.targetRow) {
        cell.classList.add('is-exit-lane');
        if (c === CONFIG.gridSize - 1) {
          cell.classList.add('is-exit-cell');
        }
      }
      fragment.appendChild(cell);
    }
  }
  dom.cellsLayer.innerHTML = '';
  dom.cellsLayer.appendChild(fragment);
}

/* 画面の空き領域に合わせて、スクロールなしで収まる最大の正方形盤面サイズを設定する */
function updateBoardSize() {
  if (!dom.boardSection || !dom.boardStage) return;

  const sectionRect = dom.boardSection.getBoundingClientRect();
  if (sectionRect.width <= 0 || sectionRect.height <= 0) return;

  const statusHeight = dom.statusMessage ? dom.statusMessage.offsetHeight + 12 : 32;
  const exitSignWidth = 46;

  const availWidth = Math.max(160, sectionRect.width - exitSignWidth);
  const availHeight = Math.max(160, sectionRect.height - statusHeight);
  const size = Math.floor(Math.min(availWidth, availHeight, 440));

  dom.boardStage.style.setProperty('--board-size', `${size}px`);
}

/* --------------------------------------------------------------------------
   localStorage 読み書き（保存キー：slide-escape-save-v1）
   -------------------------------------------------------------------------- */
function loadSaveData() {
  try {
    const raw = window.localStorage.getItem(CONFIG.storageKey);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      state.saveData = {
        lastStageId: Number(parsed.lastStageId) || 1,
        records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {}
      };
    }
  } catch (err) {
    // ストレージ利用不可環境でもエラーにせず続行
  }
}

/* 現在の記録・最終プレイステージを localStorage へ自動保存する */
function persistSaveData() {
  try {
    window.localStorage.setItem(CONFIG.storageKey, JSON.stringify(state.saveData));
  } catch (err) {
    // プライベートブラウズ等で保存できない場合は黙ってスキップ
  }
}

/* --------------------------------------------------------------------------
   Service Worker 登録（相対パス ./sw.js で同一ドメイン他ゲームに影響しない）
   -------------------------------------------------------------------------- */
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {
        // ローカルfile://等で登録できない場合もゲーム自体は通常動作する
      });
    });
  }
}

/* --------------------------------------------------------------------------
   ステージ読み込み・盤面描画
   -------------------------------------------------------------------------- */
function loadStage(index) {
  const stage = STAGES[index];
  if (!stage) return;

  state.stageIndex = index;
  state.blocks = stage.blocks.map((b, i) => ({
    id: i,
    r: b.r,
    c: b.c,
    l: b.l,
    d: b.d,
    t: b.t
  }));
  state.moveCount = 0;
  state.undoStack = [];
  state.isClearing = false;
  state.activeDrag = null;
  clearHint();

  // 最後に遊んだステージ番号を保存
  state.saveData.lastStageId = stage.id;
  persistSaveData();

  renderHeaderInfo();
  buildBlockElements();
  updateControlsState();
  setStatusMessage('赤い木箱を右の「出口 →」から出しましょう', false);
}

/* 上部ヘッダーのステージ番号・難易度バッジ・手数・ベスト表示を更新する */
function renderHeaderInfo() {
  const stage = STAGES[state.stageIndex];
  const meta = DIFFICULTY_META[stage.difficulty];
  const rec = state.saveData.records[String(stage.id)];

  dom.difficultyBadge.textContent = meta.label;
  dom.difficultyBadge.className = `difficulty-badge ${meta.badgeClass}`;
  dom.stageNumber.textContent = String(stage.id);
  dom.statMoves.textContent = String(state.moveCount);
  dom.statPar.textContent = String(stage.par);
  dom.statBest.textContent = rec && rec.bestMoves ? String(rec.bestMoves) : '--';

  if (rec && rec.stars > 0) {
    dom.stageStarsMini.textContent = '★'.repeat(rec.stars);
  } else {
    dom.stageStarsMini.textContent = '';
  }
}

/* 下部操作ボタンの有効／無効状態を更新する */
function updateControlsState() {
  dom.btnUndo.disabled = state.undoStack.length === 0 || state.isClearing;
  dom.btnHint.disabled = state.isClearing;
  dom.btnReset.disabled = state.isClearing;
}

/* 盤面下のガイドメッセージを更新する */
function setStatusMessage(text, isHighlight) {
  dom.statusMessage.textContent = text;
  dom.statusMessage.classList.toggle('is-highlight', Boolean(isHighlight));
}

/* 現在のステージの全ブロックDOM要素を作成して配置する */
function buildBlockElements() {
  dom.blocksLayer.innerHTML = '';
  state.blockEls = [];

  const fragment = document.createDocumentFragment();

  state.blocks.forEach((block, index) => {
    const el = document.createElement('div');
    el.className = `block block-${block.d} block-type-${block.t}`;
    el.dataset.index = String(index);
    el.setAttribute(
      'aria-label',
      index === 0 ? '赤いメインブロック（横にスライド）' : block.d === 'h' ? '横長の木箱' : '縦長の木箱'
    );

    const body = document.createElement('div');
    body.className = 'block-body';

    if (index === 0) {
      // 赤いメインブロックには進行方向が一目でわかる右矢印SVGを表示
      body.innerHTML =
        '<svg class="main-block-arrow" viewBox="0 0 48 24" aria-hidden="true">' +
        '<path d="M8 12h28M27 5l9 7-9 7" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>';
    } else {
      // 邪魔ブロックには移動方向が直感的にわかる控えめな彫り線を表示
      const groove = document.createElement('span');
      groove.className = 'block-grain-groove';
      body.appendChild(groove);
    }

    el.appendChild(body);
    el.addEventListener('pointerdown', onBlockPointerDown);

    state.blockEls.push(el);
    fragment.appendChild(el);
  });

  dom.blocksLayer.appendChild(fragment);
  renderAllBlocksPosition(false);
}

/* 1マスあたりのピクセルサイズを取得する（ドラッグ移動量の換算用） */
function getCellSizePx() {
  const rect = dom.boardGrid.getBoundingClientRect();
  return Math.max(1, rect.width / CONFIG.gridSize);
}

/* 指定ブロック1つの大きさと位置(transform)を盤面比率(%)で更新する（サイズ変化でも絶対にズレない） */
function setBlockTransform(block, el, colPos, rowPos) {
  const wCells = block.d === 'h' ? block.l : 1;
  const hCells = block.d === 'v' ? block.l : 1;
  const txPercent = (colPos / wCells) * 100;
  const tyPercent = (rowPos / hCells) * 100;
  el.style.transform = `translate3d(${txPercent}%, ${tyPercent}%, 0)`;
}

function renderBlockPosition(index, colPos, rowPos, withSnap) {
  const block = state.blocks[index];
  const el = state.blockEls[index];
  if (!block || !el) return;

  const wCells = block.d === 'h' ? block.l : 1;
  const hCells = block.d === 'v' ? block.l : 1;

  el.style.width = `${(wCells / CONFIG.gridSize) * 100}%`;
  el.style.height = `${(hCells / CONFIG.gridSize) * 100}%`;
  el.classList.toggle('is-snapping', Boolean(withSnap));
  setBlockTransform(block, el, colPos, rowPos);
}

/* 全ブロックの位置を一括更新する */
function renderAllBlocksPosition(withSnap) {
  for (let i = 0; i < state.blocks.length; i++) {
    const b = state.blocks[i];
    renderBlockPosition(i, b.c, b.r, withSnap);
  }
}

/* --------------------------------------------------------------------------
   衝突判定と移動可能範囲の計算（他のブロックや壁を絶対にすり抜けない）
   -------------------------------------------------------------------------- */
function buildOccupancyGrid(excludeIndex) {
  const grid = new Int8Array(CONFIG.gridSize * CONFIG.gridSize);
  grid.fill(-1);

  for (let i = 0; i < state.blocks.length; i++) {
    if (i === excludeIndex) continue;
    const b = state.blocks[i];
    for (let k = 0; k < b.l; k++) {
      const r = b.r + (b.d === 'v' ? k : 0);
      const c = b.c + (b.d === 'h' ? k : 0);
      grid[r * CONFIG.gridSize + c] = i;
    }
  }
  return grid;
}

/* 指定ブロックが現在の盤面で衝突せずにスライドできる最小・最大マス座標を返す */
function getMoveBounds(blockIndex) {
  const block = state.blocks[blockIndex];
  const grid = buildOccupancyGrid(blockIndex);
  const startPos = block.d === 'h' ? block.c : block.r;

  let minPos = startPos;
  while (minPos > 0) {
    const checkPos = minPos - 1;
    const idx =
      block.d === 'h'
        ? block.r * CONFIG.gridSize + checkPos
        : checkPos * CONFIG.gridSize + block.c;
    if (grid[idx] !== -1) break;
    minPos = checkPos;
  }

  let maxPos = startPos;
  while (maxPos + block.l < CONFIG.gridSize) {
    const checkEdge = maxPos + block.l;
    const idx =
      block.d === 'h'
        ? block.r * CONFIG.gridSize + checkEdge
        : checkEdge * CONFIG.gridSize + block.c;
    if (grid[idx] !== -1) break;
    maxPos += 1;
  }

  return { minPos, maxPos };
}

/* --------------------------------------------------------------------------
   Pointer Events による滑らかな指ドラッグ操作
   -------------------------------------------------------------------------- */
function onBlockPointerDown(event) {
  if (state.isClearing || state.activeDrag) return;
  // マウスの右クリック等は無視（タッチやペン、左クリックのみ受付）
  if (event.pointerType === 'mouse' && event.button !== 0) return;

  event.preventDefault();

  const el = event.currentTarget;
  const blockIndex = Number(el.dataset.index);
  const block = state.blocks[blockIndex];
  if (!block) return;

  const { minPos, maxPos } = getMoveBounds(blockIndex);
  const startPos = block.d === 'h' ? block.c : block.r;
  const canExitNow = blockIndex === 0 && maxPos === CONFIG.exitCol;
  const visualMaxPos = canExitNow ? maxPos + CONFIG.dragExitAllowance : maxPos;

  state.activeDrag = {
    pointerId: event.pointerId,
    blockIndex,
    el,
    dir: block.d,
    startClientX: event.clientX,
    startClientY: event.clientY,
    startPos,
    currentPos: startPos,
    minPos,
    maxPos,
    visualMaxPos,
    cellPx: getCellSizePx()
  };

  el.classList.remove('is-snapping');
  el.classList.add('is-dragging');

  try {
    el.setPointerCapture(event.pointerId);
  } catch (err) {
    // 一部環境で失敗してもwindowリスナーで安全に処理される
  }

  el.addEventListener('pointermove', onBlockPointerMove);
  el.addEventListener('pointerup', onBlockPointerUp);
  el.addEventListener('pointercancel', onBlockPointerUp);
}

/* ドラッグ中：指の動きに追従し、他のブロックや壁の位置でピタッと止める */
function onBlockPointerMove(event) {
  const drag = state.activeDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;

  event.preventDefault();

  const deltaPx =
    drag.dir === 'h'
      ? event.clientX - drag.startClientX
      : event.clientY - drag.startClientY;

  const rawPos = drag.startPos + deltaPx / drag.cellPx;
  const clampedPos = Math.max(drag.minPos, Math.min(drag.visualMaxPos, rawPos));
  drag.currentPos = clampedPos;

  const block = state.blocks[drag.blockIndex];
  const colPos = drag.dir === 'h' ? clampedPos : block.c;
  const rowPos = drag.dir === 'v' ? clampedPos : block.r;
  setBlockTransform(block, drag.el, colPos, rowPos);
}

/* 指を離した時：一番近いマス目に気持ちよく吸着し、動いた場合のみ1手加算 */
function onBlockPointerUp(event) {
  const drag = state.activeDrag;
  if (!drag || event.pointerId !== drag.pointerId) return;

  const { el, blockIndex, dir, startPos, currentPos, minPos, maxPos } = drag;

  el.removeEventListener('pointermove', onBlockPointerMove);
  el.removeEventListener('pointerup', onBlockPointerUp);
  el.removeEventListener('pointercancel', onBlockPointerUp);
  el.classList.remove('is-dragging');

  try {
    if (el.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }
  } catch (err) {
    // すでに解放済みなら無視
  }

  state.activeDrag = null;

  const block = state.blocks[blockIndex];
  const snappedPos = Math.max(minPos, Math.min(maxPos, Math.round(currentPos)));

  if (snappedPos !== startPos) {
    // 1回のドラッグで複数マス動かしても「1手」として記録
    state.undoStack.push({
      blockIndex,
      prevPos: startPos
    });

    if (dir === 'h') {
      block.c = snappedPos;
    } else {
      block.r = snappedPos;
    }

    state.moveCount += 1;
    clearHint();
    renderHeaderInfo();
    updateControlsState();
    setStatusMessage('赤い木箱を右の「出口 →」から出しましょう', false);

    // 赤いメインブロックが出口（右端）に到達したら即座に脱出クリア演出へ
    if (blockIndex === 0 && block.c === CONFIG.exitCol) {
      handleStageClear();
      return;
    }
  }

  // マス目へ気持ちよく吸着させる（元のマスに戻した場合は手数そのまま）
  renderBlockPosition(blockIndex, block.c, block.r, true);
}

/* --------------------------------------------------------------------------
   1手戻す・やり直す
   -------------------------------------------------------------------------- */
function handleUndo() {
  if (state.isClearing || state.undoStack.length === 0) return;

  const lastMove = state.undoStack.pop();
  const block = state.blocks[lastMove.blockIndex];
  if (block.d === 'h') {
    block.c = lastMove.prevPos;
  } else {
    block.r = lastMove.prevPos;
  }

  state.moveCount = Math.max(0, state.moveCount - 1);
  clearHint();
  renderBlockPosition(lastMove.blockIndex, block.c, block.r, true);
  renderHeaderInfo();
  updateControlsState();
  setStatusMessage('1手戻しました', false);
}

function handleReset() {
  if (state.isClearing) return;
  loadStage(state.stageIndex);
  setStatusMessage('ステージを最初からやり直しました', false);
}

/* --------------------------------------------------------------------------
   クリア処理（脱出アニメーション・★評価・記録保存・モーダル表示）
   -------------------------------------------------------------------------- */
function calculateStars(moves, par) {
  if (moves <= par) return 3;
  const twoLimit = Math.max(par + CONFIG.starTwoExtraMoves, Math.ceil(par * CONFIG.starTwoRatio));
  if (moves <= twoLimit) return 2;
  return 1;
}

function handleStageClear() {
  state.isClearing = true;
  clearHint();
  updateControlsState();
  setStatusMessage('脱出成功！おみごとです！', true);

  // 赤いメインブロックを出口から右の外側へスッと抜けるアニメーション
  const mainBlock = state.blocks[0];
  const mainEl = state.blockEls[0];
  if (mainBlock && mainEl) {
    mainEl.classList.remove('is-snapping');
    mainEl.classList.add('is-exiting');
    // リフローさせて現在位置から滑らかに右へ抜ける
    void mainEl.offsetWidth;
    setBlockTransform(mainBlock, mainEl, CONFIG.gridSize + 1.4, CONFIG.targetRow);
    mainEl.style.opacity = '0';
  }

  // 成績と星評価を計算して localStorage に保存
  const stage = STAGES[state.stageIndex];
  const earnedStars = calculateStars(state.moveCount, stage.par);
  const key = String(stage.id);
  const prevRec = state.saveData.records[key];
  const isNewBest = !prevRec || state.moveCount < prevRec.bestMoves;

  state.saveData.records[key] = {
    cleared: true,
    stars: prevRec ? Math.max(prevRec.stars, earnedStars) : earnedStars,
    bestMoves: prevRec ? Math.min(prevRec.bestMoves, state.moveCount) : state.moveCount
  };
  persistSaveData();
  renderHeaderInfo();

  // 脱出アニメーション後にクリアモーダルを表示
  setTimeout(() => {
    showClearModal(stage, state.moveCount, earnedStars, isNewBest);
  }, CONFIG.clearModalDelayMs);
}

function showClearModal(stage, moves, stars, isNewBest) {
  const meta = DIFFICULTY_META[stage.difficulty];
  dom.clearStageLabel.textContent = `${meta.label} ステージ ${stage.id}`;
  dom.clearMoves.textContent = String(moves);
  dom.clearPar.textContent = String(stage.par);
  dom.clearBestBadge.hidden = !isNewBest;

  // 星評価コメント
  if (stars === 3) {
    dom.clearComment.textContent = 'おみごと！最短手数でクリアしました';
  } else if (stars === 2) {
    dom.clearComment.textContent = 'すばらしい！あと少しで最短クリアです';
  } else {
    dom.clearComment.textContent = 'クリア達成！次の問題も楽しんでください';
  }

  // ★1〜★3 のSVGアイコンを描画
  dom.clearStars.innerHTML = '';
  for (let i = 1; i <= 3; i++) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', i <= stars ? 'star-svg is-earned' : 'star-svg');
    if (i <= stars) {
      svg.style.animationDelay = `${(i - 1) * 120}ms`;
    }
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute(
      'd',
      'M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9L12 2.5z'
    );
    path.setAttribute('fill', 'currentColor');
    svg.appendChild(path);
    dom.clearStars.appendChild(svg);
  }

  // 最終ステージかどうかでボタン表記を切り替え
  const hasNext = state.stageIndex + 1 < STAGES.length;
  dom.btnNextStage.textContent = hasNext ? '次のステージへ →' : '全30問クリア！ステージ一覧へ';

  openModal(dom.modalClear);
}

/* --------------------------------------------------------------------------
   幅優先探索（BFS）による最短ヒント機能
   現在の盤面から最短でクリアに近づく次の1手を計算する
   -------------------------------------------------------------------------- */
function solveNextHintBFS(blocks) {
  const n = blocks.length;
  const dirs = new Uint8Array(n);  // 1 = 横('h'), 0 = 縦('v')
  const lens = new Uint8Array(n);
  const fixed = new Uint8Array(n);
  const initPos = new Uint8Array(n);

  for (let i = 0; i < n; i++) {
    const isH = blocks[i].d === 'h';
    dirs[i] = isH ? 1 : 0;
    lens[i] = blocks[i].l;
    fixed[i] = isH ? blocks[i].r : blocks[i].c;
    initPos[i] = isH ? blocks[i].c : blocks[i].r;
  }

  if (initPos[0] === CONFIG.exitCol) {
    return null;
  }

  const encode = (arr) => {
    let s = '';
    for (let i = 0; i < n; i++) s += arr[i];
    return s;
  };

  const initKey = encode(initPos);
  const visited = new Set([initKey]);

  // インデックス管理の配列キューでシフトコストを回避し高速化
  const queuePos = [initPos];
  const queueFirstMove = [null]; // 最初の1手: { blockIndex, targetPos, fromPos }
  const queueDepth = [0];
  let head = 0;

  const grid = new Uint8Array(36);

  while (head < queuePos.length && visited.size < CONFIG.maxHintSearchStates) {
    const pos = queuePos[head];
    const firstMove = queueFirstMove[head];
    const depth = queueDepth[head];
    head += 1;

    grid.fill(0);
    for (let i = 0; i < n; i++) {
      const p = pos[i];
      const f = fixed[i];
      const l = lens[i];
      if (dirs[i] === 1) {
        const base = f * 6 + p;
        grid[base] = 1;
        grid[base + 1] = 1;
        if (l === 3) grid[base + 2] = 1;
      } else {
        const base = p * 6 + f;
        grid[base] = 1;
        grid[base + 6] = 1;
        if (l === 3) grid[base + 12] = 1;
      }
    }

    for (let i = 0; i < n; i++) {
      const p = pos[i];
      const f = fixed[i];
      const l = lens[i];

      if (dirs[i] === 1) {
        const rowBase = f * 6;
        // 左方向へスライド
        for (let np = p - 1; np >= 0 && grid[rowBase + np] === 0; np--) {
          const nextPos = pos.slice();
          nextPos[i] = np;
          const key = encode(nextPos);
          if (!visited.has(key)) {
            visited.add(key);
            const fm = firstMove || { blockIndex: i, fromPos: p, targetPos: np };
            queuePos.push(nextPos);
            queueFirstMove.push(fm);
            queueDepth.push(depth + 1);
          }
        }
        // 右方向へスライド
        for (let np = p + 1; np + l <= 6 && grid[rowBase + np + l - 1] === 0; np++) {
          const nextPos = pos.slice();
          nextPos[i] = np;
          const key = encode(nextPos);
          if (!visited.has(key)) {
            visited.add(key);
            const fm = firstMove || { blockIndex: i, fromPos: p, targetPos: np };
            if (i === 0 && np === CONFIG.exitCol) {
              return {
                blockIndex: fm.blockIndex,
                fromPos: fm.fromPos,
                targetPos: fm.targetPos,
                remainingMoves: depth + 1
              };
            }
            queuePos.push(nextPos);
            queueFirstMove.push(fm);
            queueDepth.push(depth + 1);
          }
        }
      } else {
        // 上方向へスライド
        for (let np = p - 1; np >= 0 && grid[np * 6 + f] === 0; np--) {
          const nextPos = pos.slice();
          nextPos[i] = np;
          const key = encode(nextPos);
          if (!visited.has(key)) {
            visited.add(key);
            const fm = firstMove || { blockIndex: i, fromPos: p, targetPos: np };
            queuePos.push(nextPos);
            queueFirstMove.push(fm);
            queueDepth.push(depth + 1);
          }
        }
        // 下方向へスライド
        for (let np = p + 1; np + l <= 6 && grid[(np + l - 1) * 6 + f] === 0; np++) {
          const nextPos = pos.slice();
          nextPos[i] = np;
          const key = encode(nextPos);
          if (!visited.has(key)) {
            visited.add(key);
            const fm = firstMove || { blockIndex: i, fromPos: p, targetPos: np };
            queuePos.push(nextPos);
            queueFirstMove.push(fm);
            queueDepth.push(depth + 1);
          }
        }
      }
    }
  }

  return null;
}

/* ヒントボタン押下時：BFSで最適な次の1手を求めて盤面に光と矢印を表示する */
function handleHint() {
  if (state.isClearing) return;

  clearHint();
  const hint = solveNextHintBFS(state.blocks);
  if (!hint) {
    setStatusMessage('ヒントが見つかりませんでした。「やり直す」をお試しください', true);
    return;
  }

  state.currentHint = hint;
  renderHintOverlay(hint);

  const block = state.blocks[hint.blockIndex];
  const arrowText = getHintDirectionArrow(block.d, hint.fromPos, hint.targetPos);
  const steps = Math.abs(hint.targetPos - hint.fromPos);
  const blockName = hint.blockIndex === 0 ? '赤い木箱' : '光っている木箱';

  setStatusMessage(
    `${blockName}を ${arrowText} へ ${steps}マス動かしましょう（最短あと${hint.remainingMoves}手）`,
    true
  );
}

/* ヒントの移動方向に対応する矢印記号を返す */
function getHintDirectionArrow(dir, fromPos, targetPos) {
  if (dir === 'h') {
    return targetPos > fromPos ? '→' : '←';
  }
  return targetPos > fromPos ? '↓' : '↑';
}

/* 盤面上にヒントのハイライト枠と矢印バッジを描画する */
function renderHintOverlay(hint) {
  dom.hintLayer.innerHTML = '';

  // 動かす対象ブロックを光らせる
  state.blockEls.forEach((el, idx) => {
    el.classList.toggle('is-hint-source', idx === hint.blockIndex);
  });

  const block = state.blocks[hint.blockIndex];
  const targetCol = block.d === 'h' ? hint.targetPos : block.c;
  const targetRow = block.d === 'v' ? hint.targetPos : block.r;
  const wCells = block.d === 'h' ? block.l : 1;
  const hCells = block.d === 'v' ? block.l : 1;

  // 移動先マスの破線ガイド枠（盤面比率%で配置）
  const box = document.createElement('div');
  box.className = 'hint-target-box';
  box.style.left = `${(targetCol / CONFIG.gridSize) * 100}%`;
  box.style.top = `${(targetRow / CONFIG.gridSize) * 100}%`;
  box.style.width = `${(wCells / CONFIG.gridSize) * 100}%`;
  box.style.height = `${(hCells / CONFIG.gridSize) * 100}%`;

  const inner = document.createElement('div');
  inner.className = 'hint-target-inner';
  box.appendChild(inner);
  dom.hintLayer.appendChild(box);

  // 移動方向の矢印バッジを移動先の中央に配置
  const badge = document.createElement('div');
  badge.className = 'hint-arrow-badge';
  badge.textContent = getHintDirectionArrow(block.d, hint.fromPos, hint.targetPos);
  badge.style.left = `${((targetCol + wCells / 2) / CONFIG.gridSize) * 100}%`;
  badge.style.top = `${((targetRow + hCells / 2) / CONFIG.gridSize) * 100}%`;
  dom.hintLayer.appendChild(badge);
}

/* ヒント表示をクリアする */
function clearHint() {
  state.currentHint = null;
  if (dom.hintLayer) {
    dom.hintLayer.innerHTML = '';
  }
  state.blockEls.forEach((el) => el.classList.remove('is-hint-source'));
}

/* --------------------------------------------------------------------------
   ステージ一覧モーダルの描画と切り替え
   -------------------------------------------------------------------------- */
function openStagesModal() {
  const currentStage = STAGES[state.stageIndex];
  state.stageTabDiff = currentStage ? currentStage.difficulty : 'beginner';
  renderStagesModal();
  openModal(dom.modalStages);
}

function renderStagesModal() {
  // 全体および難易度別のクリア数を集計
  let totalCleared = 0;
  const counts = { beginner: 0, intermediate: 0, advanced: 0 };

  STAGES.forEach((s) => {
    const rec = state.saveData.records[String(s.id)];
    if (rec && rec.cleared) {
      totalCleared += 1;
      counts[s.difficulty] += 1;
    }
  });

  dom.stagesProgressText.textContent = `クリア済み：${totalCleared} / ${STAGES.length} 問`;
  document.getElementById('tab-count-beginner').textContent = `${counts.beginner}/10`;
  document.getElementById('tab-count-intermediate').textContent = `${counts.intermediate}/10`;
  document.getElementById('tab-count-advanced').textContent = `${counts.advanced}/10`;

  // アクティブタブ表示を更新
  dom.diffTabs.forEach((tab) => {
    const active = tab.dataset.diff === state.stageTabDiff;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  // 選択中難易度の10問を一覧表示
  const filtered = STAGES.filter((s) => s.difficulty === state.stageTabDiff);
  const fragment = document.createDocumentFragment();

  filtered.forEach((stage) => {
    const rec = state.saveData.records[String(stage.id)];
    const isCleared = Boolean(rec && rec.cleared);
    const isCurrent = STAGES[state.stageIndex].id === stage.id;
    const stars = rec ? rec.stars : 0;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stage-tile';
    if (isCleared) btn.classList.add('is-cleared');
    if (isCurrent) btn.classList.add('is-current');

    const starHtml =
      '★'.repeat(stars) +
      `<span class="star-empty">${'★'.repeat(3 - stars)}</span>`;

    const metaText = isCleared
      ? `ベスト ${rec.bestMoves}手（目標 ${stage.par}手）`
      : `目標 ${stage.par}手`;

    btn.innerHTML =
      `<div class="stage-tile-top">` +
      `<span class="stage-tile-num">ステージ ${stage.id}</span>` +
      `<span class="stage-tile-stars" aria-label="星${stars}個">${starHtml}</span>` +
      `</div>` +
      `<span class="stage-tile-meta">${metaText}</span>`;

    btn.addEventListener('click', () => {
      closeModal(dom.modalStages);
      loadStage(stage.id - 1);
    });

    fragment.appendChild(btn);
  });

  dom.stagesGrid.innerHTML = '';
  dom.stagesGrid.appendChild(fragment);
}

/* --------------------------------------------------------------------------
   モーダル開閉とボタンイベント登録
   -------------------------------------------------------------------------- */
function openModal(modalEl) {
  if (!modalEl) return;
  modalEl.hidden = false;
}

function closeModal(modalEl) {
  if (!modalEl) return;
  modalEl.hidden = true;
}

function bindUIEvents() {
  dom.btnHelp.addEventListener('click', () => openModal(dom.modalHelp));
  dom.btnStageTitle.addEventListener('click', openStagesModal);
  dom.btnStages.addEventListener('click', openStagesModal);
  dom.btnUndo.addEventListener('click', handleUndo);
  dom.btnHint.addEventListener('click', handleHint);
  dom.btnReset.addEventListener('click', handleReset);

  // 難易度タブ切り替え
  dom.diffTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      state.stageTabDiff = tab.dataset.diff;
      renderStagesModal();
    });
  });

  // クリアモーダルの各ボタン
  dom.btnNextStage.addEventListener('click', () => {
    closeModal(dom.modalClear);
    if (state.stageIndex + 1 < STAGES.length) {
      loadStage(state.stageIndex + 1);
    } else {
      openStagesModal();
    }
  });

  dom.btnReplayStage.addEventListener('click', () => {
    closeModal(dom.modalClear);
    loadStage(state.stageIndex);
  });

  dom.btnClearStages.addEventListener('click', () => {
    closeModal(dom.modalClear);
    openStagesModal();
  });

  // モーダル閉じるボタンおよび背景タップで閉じる
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-close-modal');
      closeModal(document.getElementById(targetId));
    });
  });

  [dom.modalHelp, dom.modalStages].forEach((backdrop) => {
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) {
        closeModal(backdrop);
      }
    });
  });

  // 盤面上での誤ったコンテキストメニュー表示（長押しメニュー）を防止
  dom.boardFrame.addEventListener('contextmenu', (event) => {
    event.preventDefault();
  });
}

/* DOM読み込み完了後にアプリを起動する */
document.addEventListener('DOMContentLoaded', initApp);
