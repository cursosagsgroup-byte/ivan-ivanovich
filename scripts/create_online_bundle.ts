import { loadEnvConfig } from '@next/env';
import { PrismaClient } from '@prisma/client';
import {
    ONLINE_BUNDLE_ID, ONLINE_BUNDLE_TITLE, ONLINE_BUNDLE_BASE_PRICE,
    ONLINE_BUNDLE_TOTAL_MXN, ONLINE_BUNDLE_COURSE_IDS,
} from '../lib/course-bundles';

loadEnvConfig(process.cwd());
const prisma = new PrismaClient();

async function main() {
    const publish = process.argv.includes('--publish');
    const courses = await prisma.course.findMany({
        where: { id: { in: ONLINE_BUNDLE_COURSE_IDS }, language: 'es', published: true, soldOut: false },
        select: { id: true, title: true },
    });
    if (courses.length !== 2) throw new Error('Los dos cursos deben existir y estar disponibles.');

    const data = {
        title: ONLINE_BUNDLE_TITLE,
        description: 'Incluye los cursos online Team Leader en Protección Ejecutiva y Contravigilancia Para Protección Ejecutiva. Una sola compra da acceso a ambos cursos por $2,949 MXN en total, IVA incluido.',
        price: ONLINE_BUNDLE_BASE_PRICE,
        image: '/images/promociones/team-leader-contravigilancia.png',
        language: 'es',
        soldOut: false,
    };
    const bundle = await prisma.course.upsert({
        where: { id: ONLINE_BUNDLE_ID },
        create: { id: ONLINE_BUNDLE_ID, ...data, published: publish },
        update: { ...data, ...(publish ? { published: true } : {}) },
    });
    console.log(JSON.stringify({
        id: bundle.id, title: bundle.title, published: bundle.published,
        totalMXN: Math.round(bundle.price * 1.16 * 100) / 100,
        expectedTotalMXN: ONLINE_BUNDLE_TOTAL_MXN,
        includes: courses.map(c => c.title),
        checkout: `/checkout?add=${bundle.id}`,
    }, null, 2));
}

main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
}).finally(() => prisma.$disconnect());
