export interface InnValidationResult {
  status: 'empty' | 'valid_ul' | 'valid_ip' | 'incomplete' | 'invalid';
  message?: string;
}

const UL_WEIGHTS = [2, 4, 10, 3, 5, 9, 4, 6, 8];
const IP_WEIGHTS_1 = [7, 2, 4, 10, 3, 5, 9, 4, 6, 8];
const IP_WEIGHTS_2 = [3, 7, 2, 4, 10, 3, 5, 9, 4, 6, 8];

function checksum(digits: number[], weights: number[]): number {
  const sum = weights.reduce((acc, weight, idx) => acc + digits[idx] * weight, 0);
  return (sum % 11) % 10;
}

/**
 * Проверка контрольных цифр ИНН по алгоритму ФНС РФ:
 * - 10 цифр: юридическое лицо
 * - 12 цифр: индивидуальный предприниматель / физлицо
 */
export function validateInn(raw: string): InnValidationResult {
  const clean = raw.replace(/\D/g, '');
  if (!clean) {
    return { status: 'empty' };
  }
  if (clean.length < 10 || clean.length === 11 || clean.length > 12) {
    return {
      status: 'incomplete',
      message: 'ИНН должен содержать 10 цифр (ЮЛ) или 12 цифр (ИП)',
    };
  }
  const digits = clean.split('').map(Number);

  if (clean.length === 10) {
    if (checksum(digits, UL_WEIGHTS) === digits[9]) {
      return { status: 'valid_ul', message: 'ИНН юридического лица корректен' };
    }
    return { status: 'invalid', message: 'Проверьте контрольную цифру ИНН' };
  }

  const c1 = checksum(digits, IP_WEIGHTS_1);
  const c2 = checksum(digits, IP_WEIGHTS_2);
  if (c1 === digits[10] && c2 === digits[11]) {
    return { status: 'valid_ip', message: 'ИНН ИП корректен' };
  }
  return { status: 'invalid', message: 'Проверьте контрольные цифры ИНН' };
}
