import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { construirFiltroLeads } from '@/lib/lead-filters';

export const dynamic = 'force-dynamic';

/** Escapa un valor para CSV: comillas dobladas y campo entrecomillado. */
function celda(valor: string | number | null | undefined): string {
    const texto = valor === null || valor === undefined ? '' : String(valor);
    return `"${texto.replace(/"/g, '""')}"`;
}

export async function GET(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session || session.user?.role !== 'ADMIN') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const p = req.nextUrl.searchParams;
    // Los mismos filtros que la tabla: el archivo refleja lo que se ve.
    const where = construirFiltroLeads({
        origen: p.get('origen') || undefined,
        desde: p.get('desde') || undefined,
        hasta: p.get('hasta') || undefined,
        q: p.get('q') || undefined,
    });

    const leads = await prisma.lead.findMany({
        where,
        orderBy: { createdAt: 'desc' },
    });

    const cabeceras = ['Nombre', 'Email', 'Teléfono', 'Origen', 'Mensaje', 'Fecha', 'Hora'];

    const filas = leads.map((l) => {
        const fecha = new Date(l.createdAt);
        return [
            l.name,
            l.email,
            l.phone || '',
            l.source,
            l.message || '',
            fecha.toLocaleDateString('es-MX'),
            fecha.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }),
        ].map(celda).join(',');
    });

    // El BOM hace que Excel abra el archivo como UTF-8; sin él, los acentos
    // y la ñ aparecen corrompidos.
    const csv = '﻿' + [cabeceras.map(celda).join(','), ...filas].join('\r\n');

    const hoy = new Date().toISOString().slice(0, 10);
    return new NextResponse(csv, {
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="leads-${hoy}.csv"`,
            'Cache-Control': 'no-store',
        },
    });
}
