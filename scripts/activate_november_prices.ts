import { loadEnvConfig } from '@next/env';
import { PrismaClient } from '@prisma/client';
import { NOVEMBER_INDIVIDUAL_TOTALS } from '../lib/course-bundles';

loadEnvConfig(process.cwd());
const prisma = new PrismaClient();

async function main() {
    await prisma.$transaction(async tx => {
        for (const [id, total] of Object.entries(NOVEMBER_INDIVIDUAL_TOTALS)) {
            const course = await tx.course.findUniqueOrThrow({ where: { id } });
            if (course.language !== 'es' || !course.published || course.soldOut) {
                throw new Error(`Curso no disponible para promoción: ${id}`);
            }
            await tx.course.update({ where: { id }, data: { price: total / 1.16 } });
            console.log(JSON.stringify({ id, title: course.title, previousBasePrice: course.price, totalMXN: total }));
        }
    });
}

main().catch(error => { console.error(error.message); process.exitCode = 1; })
    .finally(() => prisma.$disconnect());
