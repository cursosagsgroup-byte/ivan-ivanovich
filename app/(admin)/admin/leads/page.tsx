
import { prisma } from '@/lib/prisma';

import { Metadata } from 'next';
import Link from 'next/link';
import { Users2, ArrowLeft } from 'lucide-react';
import LeadsFilters from '@/components/admin/LeadsFilters';
import { construirFiltroLeads, hayFiltrosLeadsActivos } from '@/lib/lead-filters';

export const metadata: Metadata = {
    title: 'Leads | Keting Media Admin',
};

export const dynamic = 'force-dynamic';
export const revalidate = 0;

type Busqueda = {
    origen?: string;
    desde?: string;
    hasta?: string;
    q?: string;
};

const ETIQUETAS_ORIGEN: Record<string, string> = {
    'Libro Sistema Timeline': 'Libro Sistema Timeline',
    'Website Contact Form': 'Formulario de contacto',
    'Newsletter Blog': 'Boletín del blog',
    'Lista de espera': 'Lista de espera',
};

export default async function LeadsPage({
    searchParams,
}: {
    searchParams: Promise<Busqueda>;
}) {
    const filtros = await searchParams;
    const where = construirFiltroLeads(filtros);

    const [leads, totalSinFiltrar] = await Promise.all([
        prisma.lead.findMany({
            where,
            orderBy: { createdAt: 'desc' },
        }),
        prisma.lead.count(),
    ]);

    const hayFiltros = hayFiltrosLeadsActivos(filtros);

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-4">
                    <Link href="/admin/dashboard" className="p-2 -ml-2 text-gray-500 hover:text-gray-900 hover:bg-gray-100 rounded-full transition-all">
                        <ArrowLeft className="w-5 h-5" />
                    </Link>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Users2 className="w-6 h-6" />
                        Leads
                    </h1>
                </div>
            </div>

            <LeadsFilters />

            <div className="flex items-baseline justify-between mb-3 px-1">
                <p className="text-sm text-gray-600">
                    {hayFiltros ? (
                        <>Mostrando <strong className="text-gray-900">{leads.length}</strong> de {totalSinFiltrar} leads</>
                    ) : (
                        <><strong className="text-gray-900">{leads.length}</strong> leads</>
                    )}
                </p>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-4 font-semibold text-gray-700">Nombre</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Email</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Teléfono</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Origen</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Mensaje</th>
                                <th className="px-6 py-4 font-semibold text-gray-700">Fecha</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {leads.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500">
                                        {hayFiltros
                                            ? 'Ningún lead coincide con estos filtros.'
                                            : 'No hay leads registrados.'}
                                    </td>
                                </tr>
                            ) : (
                                leads.map((lead) => (
                                    <tr key={lead.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4 font-medium text-gray-900">
                                            {lead.name || 'N/A'}
                                        </td>
                                        <td className="px-6 py-4 text-gray-600">
                                            <a href={`mailto:${lead.email}`} className="hover:text-black hover:underline">
                                                {lead.email}
                                            </a>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 whitespace-nowrap">
                                            {lead.phone ? (
                                                <a href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="hover:text-green-600 hover:underline">
                                                    {lead.phone}
                                                </a>
                                            ) : (
                                                <span className="text-gray-300">—</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-block bg-gray-100 px-2.5 py-0.5 rounded-full text-xs font-medium text-gray-700 border border-gray-200">
                                                {ETIQUETAS_ORIGEN[lead.source] || lead.source}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 max-w-[260px] truncate" title={lead.message || ''}>
                                            {lead.message || <span className="text-gray-300">—</span>}
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 whitespace-nowrap">
                                            {new Date(lead.createdAt).toLocaleDateString('es-MX', {
                                                year: 'numeric',
                                                month: 'short',
                                                day: 'numeric',
                                                hour: '2-digit',
                                                minute: '2-digit'
                                            })}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
