'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Wallet, X, CheckCircle2, Calendar, ArrowDownCircle, ArrowUpCircle } from 'lucide-react';

export type TipoMovimientoCaja =
  | 'capital_inicial'
  | 'inyeccion_capital'
  | 'compra_mercancia'
  | 'gasto_operativo'
  | 'retiro';

interface MovimientoCajaModalProps {
  isOpen: boolean;
  empresaId?: string;
  initialTipo?: TipoMovimientoCaja;
  onClose: () => void;
  onSuccess: () => void;
}

const OPCIONES_MOVIMIENTO: {
  value: TipoMovimientoCaja;
  label: string;
  naturaleza: 'ingreso' | 'egreso';
  placeholder: string;
}[] = [
  {
    value: 'capital_inicial',
    label: '💰 Capital Inicial (Base con la que empiezo)',
    naturaleza: 'ingreso',
    placeholder: 'Ej: Base inicial para arrancar el negocio',
  },
  {
    value: 'inyeccion_capital',
    label: '➕ Ingreso / Inyección de Capital',
    naturaleza: 'ingreso',
    placeholder: 'Ej: Aporte adicional de capital a caja',
  },
  {
    value: 'compra_mercancia',
    label: '🛍️ Compra de Mercancía / Surtido',
    naturaleza: 'egreso',
    placeholder: 'Ej: Compra de 10 lociones y 4 juegos de sábanas',
  },
  {
    value: 'gasto_operativo',
    label: '🧾 Gasto del Negocio (Domicilios, bolsas, etc.)',
    naturaleza: 'egreso',
    placeholder: 'Ej: Pago de envío o empaques',
  },
  {
    value: 'retiro',
    label: '💸 Retiro de Ganancias / Personal',
    naturaleza: 'egreso',
    placeholder: 'Ej: Retiro de utilidad del mes',
  },
];

export default function MovimientoCajaModal({
  isOpen,
  empresaId,
  initialTipo = 'compra_mercancia',
  onClose,
  onSuccess,
}: MovimientoCajaModalProps) {
  const [tipo, setTipo] = useState<TipoMovimientoCaja>(initialTipo);
  const [monto, setMonto] = useState('');
  const [metodoPago, setMetodoPago] = useState('efectivo');
  const [fecha, setFecha] = useState(new Date().toISOString().split('T')[0]);
  const [descripcion, setDescripcion] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTipo(initialTipo);
      setErrorMsg(null);
    }
  }, [isOpen, initialTipo]);

  if (!isOpen) return null;

  const opcionActual = OPCIONES_MOVIMIENTO.find((o) => o.value === tipo) || OPCIONES_MOVIMIENTO[2];
  const esIngreso = opcionActual.naturaleza === 'ingreso';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const numMonto = parseFloat(monto);
    if (isNaN(numMonto) || numMonto <= 0) {
      setErrorMsg('Ingresa un monto válido mayor a 0');
      setLoading(false);
      return;
    }

    if (!descripcion.trim()) {
      setErrorMsg('Agrega una breve descripción del movimiento');
      setLoading(false);
      return;
    }

    try {
      // 1. Intentar registrar vía RPC transaccional en PostgreSQL
      const { error: rpcError } = await supabase.rpc('registrar_movimiento_caja_seguro', {
        p_tipo: tipo,
        p_monto: numMonto,
        p_metodo_pago: metodoPago,
        p_descripcion: descripcion.trim(),
        p_fecha: fecha,
        p_empresa_id: empresaId || null,
      });

      if (rpcError) {
        // Fallback defensivo a inserción directa si la RPC aún no ha sido creada
        const { error: insertError } = await supabase.from('movimientos_caja').insert([
          {
            tipo,
            naturaleza: opcionActual.naturaleza,
            monto: numMonto,
            metodo_pago: metodoPago,
            descripcion: descripcion.trim(),
            fecha,
            ...(empresaId ? { empresa_id: empresaId } : {}),
          },
        ]);
        if (insertError) throw insertError;
      }

      setMonto('');
      setDescripcion('');
      onSuccess();
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error inesperado al guardar el movimiento';
      setErrorMsg('Error: ' + msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Encabezado */}
        <div className="p-5 border-b flex justify-between items-center bg-slate-50">
          <div className="flex items-center space-x-2.5">
            <div
              className={`p-2 rounded-xl ${
                esIngreso ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {esIngreso ? (
                <ArrowUpCircle className="w-5 h-5" />
              ) : (
                <ArrowDownCircle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Registrar Movimiento de Caja</h3>
              <p className="text-xs text-slate-500">
                {esIngreso ? 'Entrada de dinero a caja' : 'Salida / Compra / Gasto'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Tipo de Movimiento */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ¿Qué movimiento vas a registrar? *
            </label>
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoMovimientoCaja)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 bg-white text-sm font-medium"
            >
              {OPCIONES_MOVIMIENTO.map((op) => (
                <option key={op.value} value={op.value}>
                  {op.label}
                </option>
              ))}
            </select>
          </div>

          {/* Monto y Fecha */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Monto ($) *</label>
              <input
                type="number"
                step="100"
                min="1"
                placeholder="Ej: 500000"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                required
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-900 font-bold text-base"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Fecha *</label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  required
                  className="w-full pl-9 pr-2 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 font-medium text-xs"
                />
              </div>
            </div>
          </div>

          {/* Medio / Cuenta */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Cuenta / Medio de Pago
            </label>
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 bg-white text-sm"
            >
              <option value="efectivo">Efectivo (En mano)</option>
              <option value="nequi">Nequi</option>
              <option value="daviplata">Daviplata</option>
              <option value="transferencia">Bancolombia / Transferencia</option>
            </select>
          </div>

          {/* Descripción */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Detalle / Descripción *
            </label>
            <input
              type="text"
              placeholder={opcionActual.placeholder}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              required
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-slate-800 text-sm"
            />
          </div>

          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl border border-red-200">
              {errorMsg}
            </p>
          )}

          {/* Botones */}
          <div className="pt-2 flex space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="w-1/2 py-2.5 border border-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-100 transition text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className={`w-1/2 py-2.5 text-white font-bold rounded-xl transition text-sm flex justify-center items-center space-x-1.5 disabled:opacity-50 ${
                esIngreso
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-amber-600 hover:bg-amber-700'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Guardando...' : esIngreso ? 'Registrar Ingreso' : 'Registrar Salida'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
