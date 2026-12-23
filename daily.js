// Günlük bulmacaların bugünkü durumu ve serileri. Ana sayfadaki "Bugün" kartı ve Profilim sayfası kullanır.
// Kayıtlar oyunların kendi yerel kaydından okunur; seri hesabı da oyunların kendi kurallarıyla yapılır.
import * as harfle from './games/harfane/logic.js?v=202612231945';
import * as ladder from './games/kelime-merdiveni/logic.js?v=202612231945';

const DAILY = {
  harfane(read, now) {
    const today = harfle.dayKey(now);
    const saved = read('harfane-state-v2-daily');
    const mine = saved?.date === today ? saved : null;
    return {
      done: Boolean(mine?.gameOver),
      won: Boolean(mine?.gameOver && mine.won),
      started: Boolean(mine?.guesses?.length),
      streak: harfle.streakForDisplay(read('harfane-state-v2-statistics')?.daily, today, harfle.previousDayKey(now))
    };
  },
  'kelime-merdiveni'(read, now) {
    const today = ladder.dateKey(now);
    const saved = read('oyunarasi-kelime-merdiveni-v1');
    const mine = saved?.dailyGames?.[today];
    const streak = Number(ladder.streakForDisplay({ streak: saved?.records?.dailyStreak, lastDate: saved?.lastDailyDate }, today));
    return {
      done: mine?.status === 'won' || mine?.status === 'revealed',
      won: mine?.status === 'won',
      started: mine?.path?.length > 1,
      streak: Number.isFinite(streak) ? Math.max(0, Math.floor(streak)) : 0
    };
  }
};

const readLocal = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

export const DAILY_IDS = Object.keys(DAILY);
export const dailyStatus = (id, read = readLocal, now = new Date()) => DAILY[id](read, now);

export function dailyLabel({ done, won, started }) {
  if (won) return 'Bugünkünü çözdün';
  if (done) return 'Bugünlük bitti, yarın yenisi var';
  return started ? 'Yarım kaldı, devam et' : 'Yeni bulmaca hazır';
}
