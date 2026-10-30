import { Prisma } from '@prisma/client';

export type FiltrosLeads = {
    origen?: string;
    desde?: string;
    hasta?: string;
    q?: string;
};

/**
 * Construye la condición de búsqueda de leads a partir de los filtros.
 *
 * Vive aquí, y no en la página, porque la tabla y la exportación tienen que
 * aplicar exactamente los mismos criterios: si divergieran, el archivo
 * descargado no coincidiría con lo que el administrador está viendo.
 */
export function construirFiltroLeads(f: FiltrosLeads): Prisma.LeadWhereInput {
    const where: Prisma.LeadWhereInput = {};
    const and: Prisma.LeadWhereInput[] = [];

    if (f.origen) {
        where.source = f.origen;
    }

    if (f.desde || f.hasta) {
        const rango: Prisma.DateTimeFilter = {};
        if (f.desde) rango.gte = new Date(`${f.desde}T00:00:00`);
        // El día indicado en "hasta" se incluye completo.
        if (f.hasta) rango.lte = new Date(`${f.hasta}T23:59:59.999`);
        and.push({ createdAt: rango });
    }

    if (f.q) {
        const texto = f.q.trim();
        and.push({
            OR: [
                { name: { contains: texto, mode: 'insensitive' } },
                { email: { contains: texto, mode: 'insensitive' } },
                { phone: { contains: texto, mode: 'insensitive' } },
            ],
        });
    }

    if (and.length > 0) {
        where.AND = and;
    }

    return where;
}

/** True si hay algún filtro activo. */
export function hayFiltrosLeadsActivos(f: FiltrosLeads): boolean {
    return Boolean(f.origen || f.desde || f.hasta || f.q);
}
