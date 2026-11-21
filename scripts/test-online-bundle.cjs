// Pruebas aisladas: no cobran, no envían correos y no escriben en la base real.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');

function load(file, mocks = {}) {
    const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
    }).outputText;
    const module = { exports: {} };
    const localRequire = name => {
        if (name in mocks) return mocks[name];
        if (name.startsWith('@/')) return load(`${name.slice(2)}.ts`, mocks);
        return require(name);
    };
    new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
    return module.exports;
}

async function main() {
    const bundle = load('lib/course-bundles.ts');
    const enrollments = new Map();
    const state = { order: null, couponUses: 0, failEnrollment: false, event: null };
    const prisma = {
        enrollment: {
            upsert: args => () => {
                if (state.failEnrollment) throw new Error('Enrollment unavailable');
                const { userId, courseId } = args.create;
                const key = `${userId}:${courseId}`;
                if (!enrollments.has(key)) enrollments.set(key, { ...args.create });
                return enrollments.get(key);
            },
        },
        $transaction: async operations => operations.map(operation => operation()),
        course: { findUnique: async () => ({ id: bundle.ONLINE_BUNDLE_ID, title: bundle.ONLINE_BUNDLE_TITLE, price: bundle.ONLINE_BUNDLE_BASE_PRICE, published: true, soldOut: false }) },
        order: {
            findMany: async () => [],
            findUnique: async () => structuredClone(state.order),
            create: async ({ data }) => {
                state.order = { ...data, id: 'test-order', items: data.items.create };
                return structuredClone(state.order);
            },
            update: async ({ data }) => Object.assign(state.order, data),
        },
        coupon: {
            findUnique: async () => ({ id: 'test-coupon', isActive: true, discountType: 'PERCENTAGE', discountValue: 100 }),
            update: async () => { state.couponUses++; },
        },
        paymentConfig: { findUnique: async () => ({ enabled: true, secretKey: 'test', webhookSecret: 'test' }) },
        payment: { upsert: async () => ({}), findUnique: async () => null, create: async () => ({}), update: async () => ({}) },
    };
    const mocks = {
        '@/lib/prisma': { prisma },
        '@/lib/auth': { authOptions: {} },
        '@/lib/seminario-fulfillment': { orderHasSeminario: () => false, fulfillSeminarioBundle: async () => {} },
        'next-auth': { getServerSession: async () => ({ user: { id: 'test-user' } }) },
        'next/server': { NextResponse: { json: (body, options) => ({ body, status: options?.status || 200 }) } },
        'next/headers': { headers: async () => ({ get: () => 'test-signature' }) },
        stripe: class { webhooks = { constructEvent: () => state.event }; },
        mercadopago: {
            MercadoPagoConfig: class {},
            Payment: class { get = async () => ({ id: 'test-payment', status: 'approved', external_reference: 'test-order' }); },
        },
        nodemailer: { createTransport: () => ({ sendMail: async () => {} }) },
    };
    const orderRoute = load('app/api/orders/route.ts', mocks);
    const request = couponCode => ({ json: async () => ({
        items: [{ courseId: bundle.ONLINE_BUNDLE_ID, price: 1 }],
        billingDetails: { firstName: 'Prueba', lastName: 'Paquete', email: 'bundle-test@example.invalid' },
        couponCode,
    }) });

    let result = await orderRoute.POST(request());
    assert.equal(result.status, 200);
    assert.equal(result.body.total, 2949, 'El servidor cobra el precio real, IVA incluido');
    assert.equal(result.body.currency, 'MXN');
    assert.equal(state.order.status, 'pending');
    assert.equal(enrollments.size, 0, 'No concede acceso antes del pago');

    const completion = load('lib/order-completion.ts', mocks);
    state.failEnrollment = true;
    await assert.rejects(() => completion.completePaidOrder('test-order'), /Enrollment unavailable/);
    assert.equal(state.order.status, 'pending', 'Un fallo de acceso permite reintentar');
    state.failEnrollment = false;
    await completion.completePaidOrder('test-order', 'mercadopago');
    assert.equal(enrollments.size, 2);
    assert(!enrollments.has(`test-user:${bundle.ONLINE_BUNDLE_ID}`), 'No crea un curso vacío en el panel');
    enrollments.get(`test-user:${bundle.ONLINE_BUNDLE_COURSE_IDS[0]}`).progress = 73;
    await completion.completePaidOrder('test-order', 'mercadopago');
    assert.equal(enrollments.size, 2);
    assert.equal(enrollments.get(`test-user:${bundle.ONLINE_BUNDLE_COURSE_IDS[0]}`).progress, 73);

    const mp = load('app/api/webhooks/mercadopago/route.ts', mocks);
    enrollments.clear();
    state.order.status = 'pending';
    const mpRequest = { url: 'https://example.invalid/api/webhooks/mercadopago', json: async () => ({ type: 'payment', data: { id: 'test-payment' } }) };
    assert.equal((await mp.POST(mpRequest)).status, 200);
    assert.equal((await mp.POST(mpRequest)).status, 200);
    assert.equal(enrollments.size, 2);

    const stripe = load('app/api/webhooks/stripe/route.ts', mocks);
    const stripeRequest = { text: async () => '{}' };
    for (const type of ['checkout.session.completed', 'payment_intent.succeeded']) {
        enrollments.clear();
        state.order.status = 'pending';
        state.event = { type, data: { object: { id: 'test-payment', metadata: { orderId: 'test-order' }, payment_status: 'paid', amount: 294900, currency: 'mxn' } } };
        assert.equal((await stripe.POST(stripeRequest)).status, 200);
        assert.equal((await stripe.POST(stripeRequest)).status, 200);
        assert.equal(enrollments.size, 2, `${type} concede ambos accesos sin duplicados`);
    }
    enrollments.clear();
    state.order.status = 'pending';
    state.event = { type: 'checkout.session.completed', data: { object: { metadata: { orderId: 'test-order' }, payment_status: 'unpaid' } } };
    await stripe.POST(stripeRequest);
    assert.equal(enrollments.size, 0);
    assert.equal(state.order.status, 'pending');

    result = await orderRoute.POST(request('FREE'));
    assert.equal(result.body.total, 0);
    assert.equal(result.body.freeOrder, true);
    assert.equal(enrollments.size, 2);
    assert.equal(state.couponUses, 1);
    assert.deepEqual(bundle.getEnrollmentCourseIds([{ courseId: 'regular-course' }]), ['regular-course']);
    assert.deepEqual(bundle.getEnrollmentCourseIds([{ courseId: bundle.ONLINE_BUNDLE_ID }, { courseId: bundle.ONLINE_BUNDLE_COURSE_IDS[0] }]), bundle.ONLINE_BUNDLE_COURSE_IDS);
    // Una promoción debe recalcular el cobro, no reutilizar el importe anterior.
    const individualId = bundle.ONLINE_BUNDLE_COURSE_IDS[0];
    prisma.course.findUnique = async () => ({ id: individualId, title: 'Team Leader', price: 1600 / 1.16, published: true, soldOut: false });
    prisma.order.findMany = async () => [{ id: 'old-price-order', total: 2204, currency: 'MXN', items: [{ courseId: individualId }] }];
    const individualBody = await request().json();
    individualBody.items = [{ courseId: individualId, price: 1 }];
    result = await orderRoute.POST({ json: async () => individualBody });
    assert.equal(result.body.total, 1600);
    assert.notEqual(result.body.orderId, 'old-price-order');
    console.log('PASS: total MXN, pago pendiente, ambos accesos, progreso, reintentos, Stripe, MercadoPago, cupón y cursos individuales.');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
