// El catálogo almacena precios antes de IVA; el paquete cuesta $2,949 finales.
export const ONLINE_BUNDLE_ID = 'paquete-team-leader-contravigilancia';
export const ONLINE_BUNDLE_LANDING_PATH = '/promocion';
export const ONLINE_BUNDLE_TITLE = 'Paquete Team Leader + Contravigilancia';
export const ONLINE_BUNDLE_TOTAL_MXN = 2949;
export const ONLINE_BUNDLE_BASE_PRICE = ONLINE_BUNDLE_TOTAL_MXN / 1.16;
export const ONLINE_BUNDLE_COURSE_IDS = [
    'cmio13v7r000064w1fs838sgw',
    'cmio13v7u000164w1bhkqj8ej',
];

// Precios finales en MXN de las ofertas individuales de noviembre (IVA incluido).
export const NOVEMBER_INDIVIDUAL_TOTALS: Record<string, number> = {
    'cmio13v7r000064w1fs838sgw': 1600,
    'cmio13v7u000164w1bhkqj8ej': 1900,
};

// El paquete es un producto de venta: el alumno recibe los dos cursos originales.
export function getEnrollmentCourseIds(items: { courseId: string }[]): string[] {
    return [...new Set(items.flatMap(({ courseId }) =>
        courseId === ONLINE_BUNDLE_ID ? ONLINE_BUNDLE_COURSE_IDS : [courseId]
    ))];
}
