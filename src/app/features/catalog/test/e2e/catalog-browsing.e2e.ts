import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PRODUCT = {
  id: 1,
  category: { id: 2, title: 'Rosas' },
  title: 'Ramo de rosas',
  description: '<p>Doce rosas rojas</p>',
  price: 25,
  active: true,
  images: [],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

test('a visitor can filter the public catalog and view a product', async ({ page }) => {
  await page.route('**/api/auth/csrf', (route) => route.fulfill({ json: { headerName: 'X-XSRF-TOKEN', token: 'test-token' } }));
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/categories?**', (route) =>
    route.fulfill({
      json: {
        items: [{ id: 2, title: 'Rosas', description: '', active: true, createdAt: '', updatedAt: '' }],
        page: 0,
        size: 100,
        totalElements: 1,
        totalPages: 1,
      },
    }),
  );
  await page.route('**/api/products?**', (route) => {
    const url = new URL(route.request().url());
    return route.fulfill({
      json: {
        items: url.searchParams.has('q') ? [PRODUCT] : [],
        page: 0,
        size: 12,
        totalElements: url.searchParams.has('q') ? 1 : 0,
        totalPages: url.searchParams.has('q') ? 1 : 0,
      },
    });
  });
  await page.route('**/api/products/1', (route) => route.fulfill({ json: PRODUCT }));

  await page.goto('/catalog');
  await expect(page.getByRole('heading', { name: 'Catálogo floral' })).toBeVisible();
  await expect(page.getByText('No hay productos que coincidan con los filtros.')).toBeVisible();

  await page.getByLabel('Buscar').fill(' rosas ');
  await page.getByLabel('Categoría').selectOption('2');
  await page.getByLabel('Precio mínimo').fill('60');
  await page.getByLabel('Precio máximo').fill('50');
  await page.getByLabel('Ordenar por').selectOption('price');
  await page.getByLabel('Dirección').selectOption('asc');
  await page.getByRole('button', { name: 'Aplicar' }).click();
  await expect(page.getByText('El máximo debe ser mayor o igual al mínimo.')).toBeVisible();
  await page.getByLabel('Precio mínimo').fill('0');

  const filteredRequest = page.waitForRequest(
    (request) => new URL(request.url()).pathname === '/api/products' && new URL(request.url()).searchParams.has('q'),
  );
  await page.getByRole('button', { name: 'Aplicar' }).click();
  const params = new URL((await filteredRequest).url()).searchParams;
  expect(Object.fromEntries(params)).toMatchObject({
    page: '0',
    size: '12',
    q: 'rosas',
    categoryId: '2',
    minPrice: '0',
    maxPrice: '50',
    sortBy: 'price',
    direction: 'asc',
  });
  await expect(page.getByRole('heading', { name: PRODUCT.title })).toBeVisible();

  await page.getByRole('link', { name: `Ver detalle de ${PRODUCT.title}` }).click();
  await expect(page).toHaveURL(/\/catalog\/1$/);
  await expect(page.getByRole('heading', { level: 1, name: PRODUCT.title })).toBeVisible();
  await expect(page.getByText('Doce rosas rojas')).toBeVisible();
  await expect(page.getByText('No hay imágenes disponibles.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Volver al catálogo' })).toBeVisible();
});

test('a customer can add a product to the cart directly from the catalog', async ({ page }) => {
  let csrfToken = 'initial-cart-token';
  let csrfRequests = 0;
  const postStatuses: number[] = [];
  await page.route('**/api/auth/csrf', (route) => {
    csrfRequests++;
    return route.fulfill({
      headers: { 'Set-Cookie': `XSRF-TOKEN=${csrfToken}; Path=/; SameSite=Lax` },
      json: { headerName: 'X-XSRF-TOKEN', token: csrfToken },
    });
  });
  await page.route('**/api/me', (route) =>
    route.fulfill({ json: { id: 3, personId: 4, names: 'Ana', lastNames: 'Pérez', email: 'ana@example.com', role: 'CUSTOMER' } }),
  );
  await page.route('**/api/categories?**', (route) => route.fulfill({ json: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 } }));
  await page.route('**/api/products?**', (route) =>
    route.fulfill({ json: { items: [PRODUCT], page: 0, size: 12, totalElements: 1, totalPages: 1 } }),
  );
  await page.route('**/api/cart/items', (route) => {
    if (route.request().headers()['x-xsrf-token'] !== csrfToken) {
      postStatuses.push(403);
      return route.fulfill({ status: 403, json: { code: 'CSRF_TOKEN_INVALID' } });
    }
    postStatuses.push(201);
    // Model a server/another tab replacing the cookie between additions.
    csrfToken = `rotated-cart-token-${postStatuses.length}`;
    return route.fulfill({
      status: 201,
      headers: { 'Set-Cookie': `XSRF-TOKEN=${csrfToken}; Path=/; SameSite=Lax` },
      json: {
        id: 1,
        items: [
          {
            id: 10,
            product: { id: PRODUCT.id, title: PRODUCT.title, imageUrl: null, available: true },
            quantity: 1,
            unitPrice: PRODUCT.price,
            subtotal: PRODUCT.price,
          },
        ],
        total: PRODUCT.price,
      },
    });
  });

  await page.goto('/catalog');
  await page.getByLabel(`Cantidad para ${PRODUCT.title}`).fill('0');
  await page.getByRole('button', { name: `Agregar ${PRODUCT.title} al carrito` }).click();
  await expect(page.getByText('Ingresa una cantidad entera entre 1 y 100.')).toBeVisible();
  await page.getByLabel(`Cantidad para ${PRODUCT.title}`).fill('3');
  const addRequest = page.waitForRequest((request) => new URL(request.url()).pathname === '/api/cart/items' && request.method() === 'POST');
  await page.getByRole('button', { name: `Agregar ${PRODUCT.title} al carrito` }).click();

  expect((await addRequest).postDataJSON()).toEqual({ productId: PRODUCT.id, quantity: 3 });
  await expect(page.getByText(`${PRODUCT.title} se agregó al carrito.`)).toBeVisible();
  await expect(page).toHaveURL(/\/catalog$/);

  for (let attempt = 0; attempt < 2; attempt++) {
    const response = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/cart/items');
    await page.getByRole('button', { name: `Agregar ${PRODUCT.title} al carrito` }).click();
    expect((await response).status()).toBe(201);
    await expect(page.getByRole('button', { name: `Agregar ${PRODUCT.title} al carrito` })).toBeEnabled();
  }
  expect(postStatuses).toEqual([201, 201, 201]);
  expect(csrfRequests).toBe(1);
});

test('displays product photos with varied aspect ratios without image warnings', async ({ page }) => {
  const imageWarnings: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('NG02952')) imageWarnings.push(message.text());
  });
  const productWithImage = { ...PRODUCT, images: [{ id: 1, url: '/api/product-images/portrait.svg' }] };
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/categories?**', (route) => route.fulfill({ json: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 } }));
  await page.route('**/api/products?**', (route) =>
    route.fulfill({ json: { items: [productWithImage], page: 0, size: 12, totalElements: 1, totalPages: 1 } }),
  );
  await page.route('**/api/products/1', (route) => route.fulfill({ json: productWithImage }));
  await page.route('**/api/product-images/portrait.svg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="626" height="543"><rect width="626" height="543" fill="green"/></svg>',
    }),
  );

  await page.goto('/catalog');
  const cardImage = page.getByRole('img', { name: `${PRODUCT.title}, imagen 1` });
  await expect.poll(() => cardImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(626);
  await page.getByRole('link', { name: `Ver detalle de ${PRODUCT.title}` }).click();
  const detailImage = page.getByRole('img', { name: `${PRODUCT.title}, imagen 1` });
  await expect.poll(() => detailImage.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(543);
  await expect(page.getByRole('button', { name: 'Imagen siguiente' })).toHaveCount(0);
  expect(imageWarnings).toEqual([]);
});

test('product carousel supports every image, keyboard navigation and mobile accessibility', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  const images = [1, 2, 3].map((id) => ({ id, url: `/api/product-images/${id}.svg` }));
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/products/1', (route) => route.fulfill({ json: { ...PRODUCT, images } }));
  await page.route('**/api/product-images/*.svg', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="green"/></svg>',
    }),
  );
  await page.goto('/catalog/1');
  const carousel = page.getByRole('region', { name: PRODUCT.title });
  const next = carousel.getByRole('button', { name: 'Imagen siguiente' });
  await expect(carousel.getByText('Imagen 1 de 3', { exact: true })).toBeVisible();
  await next.click();
  await expect(carousel.getByRole('img', { name: `${PRODUCT.title}, imagen 2` })).toHaveAttribute('src', images[1].url);
  await expect(next).toBeFocused();
  await next.press('ArrowRight');
  await expect(carousel.getByText('Imagen 3 de 3', { exact: true })).toBeVisible();
  await next.press('ArrowRight');
  await expect(carousel.getByText('Imagen 1 de 3', { exact: true })).toBeVisible();
  await next.press('ArrowLeft');
  await expect(carousel.getByText('Imagen 3 de 3', { exact: true })).toBeVisible();
  await carousel.getByRole('button', { name: 'Ver imagen 2 de 3' }).click();
  await expect(carousel.getByRole('button', { name: 'Ver imagen 2 de 3' })).toHaveAttribute('aria-pressed', 'true');
  await carousel.getByRole('button', { name: 'Imagen anterior' }).click();
  await expect(carousel.getByText('Imagen 1 de 3', { exact: true })).toBeVisible();

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  expect(pageErrors).toEqual([]);
});

test('catalog carousels load additional original images only when navigated', async ({ page }) => {
  const imageRequests: string[] = [];
  const products = Array.from({ length: 12 }, (_, index) => ({
    ...PRODUCT,
    id: index + 1,
    title: `Arreglo ${index + 1}`,
    images: [1, 2, 3].map((image) => ({ id: image, url: `/api/product-images/product-${index + 1}-${image}.svg` })),
  }));
  await page.route('**/api/me', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/categories?**', (route) => route.fulfill({ json: { items: [], page: 0, size: 100, totalElements: 0, totalPages: 0 } }));
  await page.route('**/api/products?**', (route) =>
    route.fulfill({ json: { items: products, page: 0, size: 12, totalElements: 12, totalPages: 1 } }),
  );
  await page.route('**/api/product-images/*.svg', (route) => {
    imageRequests.push(new URL(route.request().url()).pathname);
    return route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="green"/></svg>',
    });
  });

  await page.goto('/catalog');
  const firstCarousel = page.getByRole('region', { name: 'Arreglo 1', exact: true });
  await firstCarousel.scrollIntoViewIfNeeded();
  const firstImage = firstCarousel.getByRole('img');
  await expect.poll(() => firstImage.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(600);
  await expect(page.locator('app-image-carousel img')).toHaveCount(12);
  await expect(page.locator('app-image-carousel img[loading="lazy"]')).toHaveCount(12);
  await expect(page.getByRole('group', { name: 'Seleccionar imagen' })).toHaveCount(0);
  expect(imageRequests.every((url) => url.endsWith('-1.svg'))).toBe(true);

  const secondImageResponse = page.waitForResponse('**/api/product-images/product-1-2.svg');
  await firstCarousel.getByRole('button', { name: 'Imagen siguiente' }).click();
  await secondImageResponse;
  await expect(firstImage).toHaveAttribute('src', products[0].images[1].url);
  await expect(firstImage).toHaveClass(/image-carousel__image--loaded/);
  await expect(firstImage).toHaveCSS('animation-name', /carousel-image-fade-in$/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(firstImage).toHaveCSS('animation-name', 'none');
  expect(imageRequests.filter((url) => !url.endsWith('-1.svg'))).toEqual(['/api/product-images/product-1-2.svg']);
  await expect(page.getByRole('region', { name: 'Arreglo 2', exact: true }).getByText('Imagen 1 de 3', { exact: true })).toBeVisible();
  await firstCarousel.getByRole('button', { name: 'Imagen anterior' }).click();
  await expect(firstImage).toHaveAttribute('src', products[0].images[0].url);

  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 900 });
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
