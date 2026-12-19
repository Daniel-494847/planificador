import type { PatDataTrimestre } from '../pat.types';
import primero from './primero';
import segundo from './segundo';
import tercero from './tercero';
import cuarto from './cuarto';
import quinto from './quinto';
import sexto from './sexto';

export const patDataPorCurso: Record<string, Record<string, PatDataTrimestre>> = {
  '1': primero,
  '2': segundo,
  '3': tercero,
  '4': cuarto,
  '5': quinto,
  '6': sexto,
};
