// 부모님 입력 링크로 들어온 숙제 · 진도를 내 자료로: 숙제는 「엄마」 과외 숙제, 진도는 그 과목의 학교 진도
import type { ParentInboxItem } from '../auth/api';
import { alive, type DateStr, type Homework, type StudyData, type Subject, type Tutor } from './model';

export const MOM_TUTOR = 'parent-mom';

/** 엄마가 고른 과목 → 내 과목 (이름으로). 탐구는 통합사회 · 통합과학 · 사회 · 과학 중 처음 것 */
export function matchSubject(subjects: Subject[], name: string): Subject | undefined {
  const n = (s: string) => s.replace(/\s/g, '');
  if (name === '탐구') return subjects.find((s) => /통합|사회|과학|탐구/.test(n(s.name)));
  if (name === '기타') return undefined;
  return subjects.find((s) => n(s.name) === name) ?? subjects.find((s) => n(s.name).includes(name));
}

type Put = { c: 'tutors' | 'homework' | 'subjects'; item: { id: string } & Record<string, unknown> };

/** 들어온 것들을 넣을 항목으로. id 는 들어온 것마다 정해져서 두 번 넣어도 하나 */
export function applyParentItems(d: Pick<StudyData, 'subjects' | 'tutors'>, items: ParentInboxItem[], today: DateStr, newId: () => string): Put[] {
  const subjects = alive(d.subjects).sort((a, b) => a.order - b.order);
  const out: Put[] = [];
  const hw = items.filter((x) => x.kind === 'hw');
  if (hw.length && (!d.tutors[MOM_TUTOR] || d.tutors[MOM_TUTOR].deleted)) {
    const tutor: Omit<Tutor, 'updatedAt'> = { id: MOM_TUTOR, name: '엄마', subjectId: matchSubject(subjects, '수학')?.id ?? '', weekdays: [], cancelled: [], extra: [] };
    out.push({ c: 'tutors', item: tutor as never });
  }
  for (const x of hw) {
    if (x.kind !== 'hw') continue;
    const mine = matchSubject(subjects, x.subject);
    const tag = x.subject === '수학' ? '' : `[${mine?.name ?? x.subject}] `;
    const h: Omit<Homework, 'updatedAt'> = {
      id: `parent-${x.id}`,
      tutorId: MOM_TUTOR,
      given: today,
      due: x.due < today ? today : x.due,
      dueManual: true,
      includeDue: true,
      items: x.text.split('\n').map((t) => ({ id: newId(), kind: 'text' as const, text: tag + t })),
      note: '엄마가 넣은 숙제',
    };
    out.push({ c: 'homework', item: h as never });
  }
  // 진도: 과목마다 모아서 한 번에 (최근 30개)
  const bySub = new Map<string, Subject>();
  for (const x of items) {
    if (x.kind !== 'progress') continue;
    const s = matchSubject(subjects, x.subject);
    if (!s) continue;
    const cur = bySub.get(s.id) ?? s;
    bySub.set(s.id, { ...cur, progress: [...(cur.progress ?? []), { date: today, text: x.text, at: x.at }].slice(-30) });
  }
  for (const s of bySub.values()) out.push({ c: 'subjects', item: s as never });
  return out;
}

/** 진도를 넣을 과목이 없는 것 (알려 주기만) */
export const unmatchedProgress = (subjects: Subject[], items: ParentInboxItem[]) => items.filter((x) => x.kind === 'progress' && !matchSubject(subjects, x.subject));
