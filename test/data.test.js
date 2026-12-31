import test from 'node:test';
import assert from 'node:assert/strict';

import { STUDY_PROGRAMS, resolveStudyProgramFromNim } from '../src/modules/data.js';

test('STUDY_PROGRAMS defines UPNVJ FIK NIM codes (510 confirmed, others tentative)', () => {
  assert.deepEqual(STUDY_PROGRAMS, [
    { value: 'D3 Sistem Informasi', code: '501' },
    { value: 'S1 Informatika', code: '510' },
    { value: 'S1 Sistem Informasi', code: '512' },
    { value: 'S1 Sains Data', code: '514' },
  ]);
});

test('resolveStudyProgramFromNim resolves configured program codes and ignores unknown/short NIMs', () => {
  assert.equal(resolveStudyProgramFromNim('2410501001'), 'D3 Sistem Informasi');
  assert.equal(resolveStudyProgramFromNim('2410510001'), 'S1 Informatika');
  assert.equal(resolveStudyProgramFromNim('2410512001'), 'S1 Sistem Informasi');
  assert.equal(resolveStudyProgramFromNim('2410514001'), 'S1 Sains Data');
  assert.equal(resolveStudyProgramFromNim('2410599001'), null);
  assert.equal(resolveStudyProgramFromNim('241051'), null);
  assert.equal(resolveStudyProgramFromNim(''), null);
});
