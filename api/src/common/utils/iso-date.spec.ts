import { formatIsoUtc, parseIsoUtc } from './iso-date';

describe('parseIsoUtc', () => {
  it('parsea una fecha válida en UTC', () => {
    expect(parseIsoUtc('2025-11-26T17:03:38Z')?.toISOString()).toBe(
      '2025-11-26T17:03:38.000Z',
    );
  });

  it('acepta el 29 de febrero en año bisiesto', () => {
    expect(parseIsoUtc('2028-02-29T00:00:00Z')).not.toBeNull();
  });

  it.each([
    ['2026-02-30T10:00:00Z', 'día inexistente'],
    ['2026-02-29T10:00:00Z', '29/02 en año no bisiesto'],
    ['2026-13-01T10:00:00Z', 'mes 13'],
    ['2026-01-01T24:00:00Z', 'hora 24'],
    ['15/03/2026 10:00', 'otro formato'],
    ['2026-03-15T10:00:00', 'sin Z'],
    ['2026-03-15T10:00:00.000Z', 'con milisegundos'],
    ['2026-03-15T10:00:00-03:00', 'con offset'],
    ['', 'vacía'],
  ])('rechaza %s (%s)', (value) => {
    expect(parseIsoUtc(value)).toBeNull();
  });
});

describe('formatIsoUtc', () => {
  it('formatea sin milisegundos', () => {
    expect(formatIsoUtc(new Date('2026-04-02T18:45:00.123Z'))).toBe(
      '2026-04-02T18:45:00Z',
    );
  });

  it('hace round-trip con parseIsoUtc', () => {
    const value = '2026-01-31T14:36:50Z';
    expect(formatIsoUtc(parseIsoUtc(value)!)).toBe(value);
  });
});
