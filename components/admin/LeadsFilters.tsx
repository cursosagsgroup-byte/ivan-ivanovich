'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';
import { Search, X, Loader2, Download } from 'lucide-react';

const ORIGENES = [
    { valor: 'Libro Sistema Timeline', etiqueta: 'Libro Sistema Timeline' },
    { valor: 'Website Contact Form', etiqueta: 'Formulario de contacto' },
    { valor: 'Newsletter Blog', etiqueta: 'Boletín del blog' },
    { valor: 'Lista de espera', etiqueta: 'Lista de espera' },
];

/**
 * Filtros de la tabla de leads. El origen vive en la URL, no en el
 * componente: así el listado filtrado se puede compartir, guardar en
 * marcadores y sobrevive a recargar la página. Mismo patrón que
 * OrdersFilters.
 */
export default function LeadsFilters() {
    const router = useRouter();
    const rawParams = useSearchParams();
    const searchParams = useMemo(
        () => new URLSearchParams(rawParams?.toString() ?? ''),
        [rawParams]
    );
    const [pendiente, iniciarTransicion] = useTransition();
    const [busqueda, setBusqueda] = useState(searchParams.get('q') ?? '');

    const valor = (clave: string) => searchParams.get(clave) ?? '';

    const aplicar = (cambios: Record<string, string>) => {
        const params = new URLSearchParams(searchParams.toString());
        for (const [clave, v] of Object.entries(cambios)) {
            if (v) params.set(clave, v);
            else params.delete(clave);
        }
        iniciarTransicion(() => {
            router.replace(params.toString() ? `?${params.toString()}` : '?', { scroll: false });
        });
    };

    const hayFiltros = ['origen', 'desde', 'hasta', 'q'].some((k) => searchParams.get(k));

    const limpiar = () => {
        setBusqueda('');
        iniciarTransicion(() => router.replace('?', { scroll: false }));
    };

    const campo = 'px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-black focus:border-transparent bg-white';

    return (
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
            <div className="flex flex-wrap items-end gap-3">
                {/* Búsqueda por nombre, correo o teléfono */}
                <div className="flex-1 min-w-[220px]">
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Buscar</label>
                    <form
                        onSubmit={(e) => { e.preventDefault(); aplicar({ q: busqueda.trim() }); }}
                        className="relative"
                    >
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            value={busqueda}
                            onChange={(e) => setBusqueda(e.target.value)}
                            onBlur={() => aplicar({ q: busqueda.trim() })}
                            placeholder="Nombre, correo o teléfono"
                            className={`${campo} pl-9 w-full`}
                        />
                    </form>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Origen</label>
                    <select
                        value={valor('origen')}
                        onChange={(e) => aplicar({ origen: e.target.value })}
                        className={`${campo} max-w-[220px]`}
                    >
                        <option value="">Todos</option>
                        {ORIGENES.map((o) => (
                            <option key={o.valor} value={o.valor}>{o.etiqueta}</option>
                        ))}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Desde</label>
                    <input
                        type="date"
                        value={valor('desde')}
                        onChange={(e) => aplicar({ desde: e.target.value })}
                        className={campo}
                    />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">Hasta</label>
                    <input
                        type="date"
                        value={valor('hasta')}
                        onChange={(e) => aplicar({ hasta: e.target.value })}
                        className={campo}
                    />
                </div>

                {hayFiltros && (
                    <button
                        onClick={limpiar}
                        className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-600 hover:text-black hover:bg-gray-100 rounded-lg transition-colors"
                    >
                        <X className="w-4 h-4" />
                        Limpiar
                    </button>
                )}

                {/* Descarga los leads que cumplen los filtros actuales, no todos */}
                <a
                    href={`/api/admin/leads/export${searchParams.toString() ? `?${searchParams.toString()}` : ''}`}
                    className="flex items-center gap-1.5 px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors"
                >
                    <Download className="w-4 h-4" />
                    Exportar CSV
                </a>

                {pendiente && <Loader2 className="w-4 h-4 animate-spin text-gray-400 mb-2.5" />}
            </div>
        </div>
    );
}
