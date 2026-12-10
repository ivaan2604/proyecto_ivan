import { describe, expect, it } from 'vitest';
import { demoData } from '../../demo';
import { bolsilloReal, costeTotalPropio, desgloseBolsillo, totalesReforma, fasesResultado, mesesOrdenados, totalesGastos } from '../derive';
import { validateAppData } from '../schema';

describe('datos de la demo', () => {
  it('son válidos y pasan la validación sin cambios', () => {
    const d = demoData();
    expect(validateAppData(d)).toEqual(d);
  });
  it('compra pagada, alquiler en marcha y meses registrados hasta octubre de 2026', () => {
    const d = demoData();
    expect(totalesGastos(d).pendiente).toBe(0);
    const meses = mesesOrdenados(d);
    expect(meses[0]).toBe('2025-04');
    expect(meses.at(-1)).toBe('2026-10');
    expect(d.meses['2025-05'].ingresos).toHaveLength(0);
    expect(d.meses['2025-06'].ingresos.map((l) => l.concepto)).toContain('Alquiler');
    expect(fasesResultado(d).length).toBeGreaterThan(0);
    expect(bolsilloReal(d).aportado).toBeGreaterThan(0);
  });
  it('el desglose de tu bolsillo suma lo mismo que la cifra principal', () => {
    const d = demoData();
    const { lineas, total } = desgloseBolsillo(d);
    expect(total).toBe(bolsilloReal(d).aportado);
    expect(lineas.map((l) => l.concepto)).toEqual(expect.arrayContaining(['Precio del piso pagado', 'Impuestos y gastos de compra']));
  });
});

describe('partida de reforma abierta', () => {
  it('su presupuesto es lo que suman los pagos: sin desviación ni resto pendiente', () => {
    const d = demoData();
    d.reforma.partidas = [{
      id: 'm', concepto: 'Materiales', presupuesto: 100, abierta: true, tipo: 'mejora',
      pagos: [
        { id: 'a', fecha: '2026-11-26', importe: 26176, estado: 'pagado', factura: '', nota: '' },
        { id: 'b', fecha: '2026-11-26', importe: 148992, estado: 'pagado', factura: '', nota: '' },
      ],
    }];
    const suma = 175168;
    const t = totalesReforma(d).partidas[0];
    expect(t.presupuesto).toBe(suma);
    expect(t.desviacion).toBe(0);
    expect(totalesGastos(d).pendiente).toBe(0);
    expect(validateAppData(d)).toEqual(d);
  });
});

describe('coste total para ti', () => {
  it('es lo aportado más lo que queda por devolver a la familia, y no cambia al pagarles una cuota', () => {
    const d = demoData();
    const a = costeTotalPropio(d);
    expect(a.total).toBe(a.aportado + a.deudaFamiliar);
    if (d.familiar.recibido && d.familiar.importe > 0) expect(a.deudaFamiliar).toBeGreaterThan(0);
  });
});

describe('pagos extra a los préstamos', () => {
  it('un pago extra a la familia sube lo aportado, baja la deuda y deja igual el coste total', () => {
    const d = demoData();
    const antes = costeTotalPropio(d);
    d.cuotas.familiar = [{ id: 'x', fecha: '2025-04-01', cuota: null, interes: null, anticipada: 100000 }];
    const sinExtra = costeTotalPropio({ ...d, cuotas: { ...d.cuotas, familiar: [{ ...d.cuotas.familiar[0], anticipada: 0 }] } });
    const conExtra = costeTotalPropio(d);
    expect(conExtra.aportado - sinExtra.aportado).toBe(100000);
    expect(sinExtra.deudaFamiliar - conExtra.deudaFamiliar).toBe(100000);
    expect(conExtra.total).toBe(sinExtra.total);
    expect(desgloseBolsillo(d).total).toBe(bolsilloReal(d).aportado);
    expect(desgloseBolsillo(d).lineas.some((l) => l.concepto === 'Pagos extra a tu familia')).toBe(true);
    expect(antes.total).toBeGreaterThan(0);
  });
});
