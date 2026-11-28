import { describeUpcProblem } from './upc';

describe('describeUpcProblem', () => {
  it.each(['010433218194', '795106933306'])('acepta %s', (upc) => {
    expect(describeUpcProblem(upc)).toBeNull();
  });

  it.each([
    ['', /obligatorio/],
    ['4.24E+11', /notación científica/],
    ['32871O122691', /no son dígitos/],
    ['8637 94026546', /no son dígitos/],
    ['10433218194', /11 dígitos: posible cero inicial perdido/],
    ['1234567890123', /13 dígitos; se esperaban 12/],
  ])('rechaza "%s"', (upc, reason) => {
    expect(describeUpcProblem(upc)).toMatch(reason);
  });
});
