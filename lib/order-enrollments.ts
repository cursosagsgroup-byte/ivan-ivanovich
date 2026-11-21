import { prisma } from '@/lib/prisma';
import { getEnrollmentCourseIds } from '@/lib/course-bundles';

export async function enrollOrderCourses(order: {
    userId: string;
    items: { courseId: string }[];
}) {
    // Ambos accesos se conceden juntos. Los reintentos conservan el progreso.
    await prisma.$transaction(getEnrollmentCourseIds(order.items).map(courseId =>
        prisma.enrollment.upsert({
            where: { userId_courseId: { userId: order.userId, courseId } },
            create: { userId: order.userId, courseId, progress: 0 },
            update: {},
        })
    ));
}
