/**
 * Smart Link & QR Menu Generator — Built-in Sample Demo Dataset
 * Brand: A Biz Code Lab
 * File: js/demo-data.js
 *
 * Clearly labeled sample data for "The Cozy Cafe".
 * Used ONLY in Interactive Demo Mode (when no Google Apps Script URL is configured)
 * so buyers can test every feature straight out of the ZIP before connecting Sheets.
 */

(function (global) {
  'use strict';

  function createDemoState() {
    const now = new Date();
    const earlierToday = new Date(now.getTime() - 1000 * 60 * 35).toISOString();
    const twoHoursAgo = new Date(now.getTime() - 1000 * 60 * 125).toISOString();
    const nowIso = now.toISOString();

    const settings = {
      businessId: 'cozy-cafe',
      businessName: 'The Cozy Cafe',
      menuTitle: 'Artisan Coffee & Fresh Bites',
      businessDescription: 'Warm neighborhood cafe serving freshly roasted espresso, loose-leaf teas, and house-made pastries daily.',
      logoUrl: '',
      logoIcon: 'coffee',
      phone: '+1 (555) 234-5678',
      whatsapp: '15552345678',
      email: 'hello@thecozycafe.example',
      address: '124 Maple Street, Downtown',
      openingHours: 'Mon–Fri: 7:00 AM – 7:00 PM | Sat–Sun: 8:00 AM – 8:00 PM',
      socialInstagram: 'https://instagram.com/',
      socialFacebook: '',
      socialWebsite: '',
      announcementBanner: 'Sample Demo Menu: Try adding items, switching to Urdu/Arabic RTL, or changing the currency in Admin!',
      showAnnouncement: true,
      isTemporarilyClosed: false,
      closureMessage: 'We are currently closed. Please check our opening hours and visit us soon!',
      holidayNotice: '',
      currency: 'USD',
      currencySymbol: '$',
      currencyPosition: 'before',
      currencyDecimals: 2,
      thousandsSeparator: ',',
      decimalSeparator: '.',
      showCurrencyCode: false,
      defaultLanguage: 'en',
      availableLanguages: ['en', 'ur', 'ar', 'es', 'fr', 'de'],
      theme: 'modern-minimal',
      primaryColor: '#0f766e',
      secondaryColor: '#1e293b',
      backgroundColor: '#f8fafc',
      fontFamily: 'system',
      borderRadius: '14',
      cardStyle: 'bordered',
      headerStyle: 'clean',
      footerText: 'The Cozy Cafe (Demo Data) • Powered by A Biz Code Lab',
      showPrices: true,
      showCategoryIcons: true,
      showProductIcons: true,
      showContactInfo: true,
      showOpeningHours: true,
      showSpecialOffers: true,
      enableOrdering: true,
      enableOrderLookup: true,
      enableDineIn: true,
      enableTakeaway: true,
      enableDelivery: true,
      minimumOrderAmount: 0,
      taxRate: 5,
      serviceChargeRate: 0,
      deliveryCharge: 3.5,
      paymentMethods: ['cash', 'pay_at_counter', 'pay_on_delivery', 'bank_transfer'],
      bankTransferInstructions: 'Bank: Sample Community Bank\nAccount Name: The Cozy Cafe LLC\nAccount #: 0000-1234-5678\nInclude your Order Reference in the transfer memo.',
      publicMenuUrl: global.SLQR_CONFIG ? global.SLQR_CONFIG.getPublicMenuUrl() : '',
      adminPollIntervalSec: 45,
      orderSoundEnabled: false,
      isPublished: true,
      publishedVersion: 1,
      publishedAt: nowIso,
      isDemoDataPresent: true
    };

    const categories = [
      { categoryId: 'demo_cat_coffee', name: 'Coffee', description: 'Freshly brewed espresso classics and specialty lattes', icon: 'coffee', displayOrder: 1, isEnabled: true, isVisible: true, createdAt: nowIso, updatedAt: nowIso },
      { categoryId: 'demo_cat_tea', name: 'Tea', description: 'Loose-leaf artisan teas served hot or iced', icon: 'leaf', displayOrder: 2, isEnabled: true, isVisible: true, createdAt: nowIso, updatedAt: nowIso },
      { categoryId: 'demo_cat_snacks', name: 'Snacks', description: 'Warm savory bites baked every morning', icon: 'croissant', displayOrder: 3, isEnabled: true, isVisible: true, createdAt: nowIso, updatedAt: nowIso },
      { categoryId: 'demo_cat_desserts', name: 'Desserts', description: 'House-made cakes, brownies, and sweet treats', icon: 'cake-slice', displayOrder: 4, isEnabled: true, isVisible: true, createdAt: nowIso, updatedAt: nowIso }
    ];

    const products = [
      {
        productId: 'demo_prod_cappuccino', categoryId: 'demo_cat_coffee', sku: 'DEMO-COF-01',
        name: 'Cappuccino', description: 'Rich double espresso topped with velvety steamed milk and silky microfoam.',
        icon: 'coffee', basePrice: 4.5, discountedPrice: null, originalPrice: null, prepTime: '4 min',
        dietary: 'Vegetarian', status: 'active', isPopular: true, isRecommended: true, isNew: false,
        isFeatured: true, isAvailable: true, displayOrder: 1, createdAt: nowIso, updatedAt: nowIso,
        variants: [
          { variantId: 'demo_var_cap_s', productId: 'demo_prod_cappuccino', groupName: 'Size', name: 'Small (8oz)', price: 3.5, additionalCharge: 0, isDefault: false, displayOrder: 1, status: 'active' },
          { variantId: 'demo_var_cap_m', productId: 'demo_prod_cappuccino', groupName: 'Size', name: 'Medium (12oz)', price: 4.5, additionalCharge: 0, isDefault: true, displayOrder: 2, status: 'active' },
          { variantId: 'demo_var_cap_l', productId: 'demo_prod_cappuccino', groupName: 'Size', name: 'Large (16oz)', price: 5.5, additionalCharge: 0, isDefault: false, displayOrder: 3, status: 'active' }
        ]
      },
      {
        productId: 'demo_prod_latte', categoryId: 'demo_cat_coffee', sku: 'DEMO-COF-02',
        name: 'Latte', description: 'Smooth espresso balanced with creamy steamed milk and light foam.',
        icon: 'coffee', basePrice: 4.75, discountedPrice: 4.25, originalPrice: 4.75, prepTime: '4 min',
        dietary: 'Vegetarian', status: 'active', isPopular: true, isRecommended: false, isNew: false,
        isFeatured: true, isAvailable: true, displayOrder: 2, createdAt: nowIso, updatedAt: nowIso,
        variants: [
          { variantId: 'demo_var_lat_s', productId: 'demo_prod_latte', groupName: 'Size', name: 'Small', price: 3.75, additionalCharge: 0, isDefault: false, displayOrder: 1, status: 'active' },
          { variantId: 'demo_var_lat_m', productId: 'demo_prod_latte', groupName: 'Size', name: 'Medium', price: 4.75, additionalCharge: 0, isDefault: true, displayOrder: 2, status: 'active' },
          { variantId: 'demo_var_lat_l', productId: 'demo_prod_latte', groupName: 'Size', name: 'Large', price: 5.75, additionalCharge: 0, isDefault: false, displayOrder: 3, status: 'active' }
        ]
      },
      {
        productId: 'demo_prod_americano', categoryId: 'demo_cat_coffee', sku: 'DEMO-COF-03',
        name: 'Americano', description: 'Bold espresso shots lengthened with hot filtered water for a crisp finish.',
        icon: 'coffee', basePrice: 3.5, discountedPrice: null, originalPrice: null, prepTime: '3 min',
        dietary: 'Vegan, Gluten-Free', status: 'active', isPopular: false, isRecommended: false, isNew: false,
        isFeatured: false, isAvailable: true, displayOrder: 3, createdAt: nowIso, updatedAt: nowIso,
        variants: []
      },
      {
        productId: 'demo_prod_green_tea', categoryId: 'demo_cat_tea', sku: 'DEMO-TEA-01',
        name: 'Green Tea', description: 'Delicate organic sencha leaves steeped to a light, refreshing aroma.',
        icon: 'leaf', basePrice: 3.25, discountedPrice: null, originalPrice: null, prepTime: '3 min',
        dietary: 'Vegan, Gluten-Free', status: 'active', isPopular: false, isRecommended: true, isNew: true,
        isFeatured: false, isAvailable: true, displayOrder: 1, createdAt: nowIso, updatedAt: nowIso,
        variants: [
          { variantId: 'demo_var_tea_h', productId: 'demo_prod_green_tea', groupName: 'Style', name: 'Hot Pot', price: 3.25, additionalCharge: 0, isDefault: true, displayOrder: 1, status: 'active' },
          { variantId: 'demo_var_tea_i', productId: 'demo_prod_green_tea', groupName: 'Style', name: 'Iced', price: 3.75, additionalCharge: 0, isDefault: false, displayOrder: 2, status: 'active' }
        ]
      },
      {
        productId: 'demo_prod_croissant', categoryId: 'demo_cat_snacks', sku: 'DEMO-SNK-01',
        name: 'Butter Croissant', description: 'Flaky, golden-baked French pastry served warm with cultured butter.',
        icon: 'croissant', basePrice: 3.75, discountedPrice: null, originalPrice: null, prepTime: '2 min',
        dietary: 'Vegetarian', status: 'active', isPopular: true, isRecommended: false, isNew: false,
        isFeatured: false, isAvailable: true, displayOrder: 1, createdAt: nowIso, updatedAt: nowIso,
        variants: []
      },
      {
        productId: 'demo_prod_chocolate_cake', categoryId: 'demo_cat_desserts', sku: 'DEMO-DES-01',
        name: 'Chocolate Cake', description: 'Moist triple-layer dark chocolate sponge with silky ganache frosting.',
        icon: 'cake-slice', basePrice: 5.95, discountedPrice: null, originalPrice: null, prepTime: '2 min',
        dietary: 'Vegetarian', status: 'active', isPopular: true, isRecommended: true, isNew: false,
        isFeatured: true, isAvailable: true, displayOrder: 1, createdAt: nowIso, updatedAt: nowIso,
        variants: []
      },
      {
        productId: 'demo_prod_brownie', categoryId: 'demo_cat_desserts', sku: 'DEMO-DES-02',
        name: 'Brownie', description: 'Fudgy walnut dark chocolate brownie with a crisp crackled top.',
        icon: 'cookie', basePrice: 4.0, discountedPrice: 3.5, originalPrice: 4.0, prepTime: '2 min',
        dietary: 'Contains Nuts', status: 'active', isPopular: false, isRecommended: false, isNew: true,
        isFeatured: false, isAvailable: true, displayOrder: 2, createdAt: nowIso, updatedAt: nowIso,
        variants: []
      }
    ];

    const translations = [
      { translationId: 'demo_tr_1', entityType: 'category', entityId: 'demo_cat_coffee', field: 'name', language: 'ur', value: 'کافی' },
      { translationId: 'demo_tr_2', entityType: 'category', entityId: 'demo_cat_tea', field: 'name', language: 'ur', value: 'چائے' },
      { translationId: 'demo_tr_3', entityType: 'category', entityId: 'demo_cat_snacks', field: 'name', language: 'ur', value: 'سنیکس' },
      { translationId: 'demo_tr_4', entityType: 'category', entityId: 'demo_cat_desserts', field: 'name', language: 'ur', value: 'میٹھے' },
      { translationId: 'demo_tr_5', entityType: 'category', entityId: 'demo_cat_coffee', field: 'name', language: 'ar', value: 'القهوة' },
      { translationId: 'demo_tr_6', entityType: 'category', entityId: 'demo_cat_tea', field: 'name', language: 'ar', value: 'الشاي' },
      { translationId: 'demo_tr_7', entityType: 'category', entityId: 'demo_cat_snacks', field: 'name', language: 'ar', value: 'الوجبات الخفيفة' },
      { translationId: 'demo_tr_8', entityType: 'category', entityId: 'demo_cat_desserts', field: 'name', language: 'ar', value: 'الحلويات' },
      { translationId: 'demo_tr_9', entityType: 'product', entityId: 'demo_prod_cappuccino', field: 'name', language: 'ar', value: 'كابتشينو' },
      { translationId: 'demo_tr_10', entityType: 'product', entityId: 'demo_prod_cappuccino', field: 'name', language: 'ur', value: 'کیپوچینو' },
      { translationId: 'demo_tr_11', entityType: 'category', entityId: 'demo_cat_coffee', field: 'name', language: 'es', value: 'Café' },
      { translationId: 'demo_tr_12', entityType: 'category', entityId: 'demo_cat_desserts', field: 'name', language: 'es', value: 'Postres' }
    ];

    const tables = [
      { tableId: 'demo_tbl_1', tableNumber: '1', label: 'Table 1', zone: 'Indoor', capacity: 2, isActive: true, createdAt: nowIso, updatedAt: nowIso },
      { tableId: 'demo_tbl_2', tableNumber: '2', label: 'Table 2', zone: 'Indoor', capacity: 4, isActive: true, createdAt: nowIso, updatedAt: nowIso },
      { tableId: 'demo_tbl_3', tableNumber: '3', label: 'Outdoor Seating', zone: 'Patio', capacity: 4, isActive: true, createdAt: nowIso, updatedAt: nowIso },
      { tableId: 'demo_tbl_4', tableNumber: '4', label: 'Counter', zone: 'Bar', capacity: 1, isActive: true, createdAt: nowIso, updatedAt: nowIso }
    ];

    const ymd = now.toISOString().slice(2, 10).replace(/-/g, '');
    const orders = [
      {
        orderId: 'demo_ord_1', orderReference: 'ORD-' + ymd + '-C101',
        customerName: 'Sarah Jenkins (Sample)', customerPhone: '+1 555-0101', customerEmail: '',
        orderType: 'dine_in', tableNumber: '2', deliveryAddress: '',
        subtotal: 14.95, tax: 0.75, serviceCharge: 0, deliveryCharge: 0, grandTotal: 15.70,
        paymentMethod: 'pay_at_counter', orderStatus: 'preparing',
        customerNotes: 'Extra hot cappuccino please.', internalNotes: 'Demo sample order',
        currency: 'USD', createdAt: earlierToday, updatedAt: earlierToday,
        items: [
          { orderItemId: 'demo_oi_1', productId: 'demo_prod_cappuccino', productName: 'Cappuccino', variantId: 'demo_var_cap_m', variantName: 'Medium (12oz)', unitPrice: 4.5, quantity: 2, lineTotal: 9.0, itemNotes: '' },
          { orderItemId: 'demo_oi_2', productId: 'demo_prod_chocolate_cake', productName: 'Chocolate Cake', variantId: '', variantName: '', unitPrice: 5.95, quantity: 1, lineTotal: 5.95, itemNotes: '' }
        ]
      },
      {
        orderId: 'demo_ord_2', orderReference: 'ORD-' + ymd + '-C102',
        customerName: 'Omar Tariq (Sample)', customerPhone: '+1 555-0148', customerEmail: '',
        orderType: 'takeaway', tableNumber: '', deliveryAddress: '',
        subtotal: 7.75, tax: 0.39, serviceCharge: 0, deliveryCharge: 0, grandTotal: 8.14,
        paymentMethod: 'cash', orderStatus: 'completed',
        customerNotes: '', internalNotes: 'Demo sample order',
        currency: 'USD', createdAt: twoHoursAgo, updatedAt: twoHoursAgo,
        items: [
          { orderItemId: 'demo_oi_3', productId: 'demo_prod_latte', productName: 'Latte', variantId: 'demo_var_lat_m', variantName: 'Medium', unitPrice: 4.25, quantity: 1, lineTotal: 4.25, itemNotes: '' },
          { orderItemId: 'demo_oi_4', productId: 'demo_prod_brownie', productName: 'Brownie', variantId: '', variantName: '', unitPrice: 3.5, quantity: 1, lineTotal: 3.5, itemNotes: '' }
        ]
      }
    ];

    const activityLogs = [
      { logId: 'demo_log_1', actor: 'demo', action: 'SEED_DEMO', entityType: 'System', entityId: '', summary: 'Loaded The Cozy Cafe sample dataset.', createdAt: twoHoursAgo },
      { logId: 'demo_log_2', actor: 'customer', action: 'CREATE_ORDER', entityType: 'Order', entityId: 'demo_ord_1', summary: 'Sample order ORD-' + ymd + '-C101 received (Table 2).', createdAt: earlierToday }
    ];

    const snapshot = {
      version: 1,
      publishedAt: nowIso,
      isPublished: true,
      settings: Object.assign({}, settings),
      categories: JSON.parse(JSON.stringify(categories)),
      products: JSON.parse(JSON.stringify(products)),
      translations: JSON.parse(JSON.stringify(translations)),
      tables: JSON.parse(JSON.stringify(tables))
    };

    return {
      settings: settings,
      categories: categories,
      products: products,
      translations: translations,
      tables: tables,
      orders: orders,
      activityLogs: activityLogs,
      publishedSnapshot: snapshot
    };
  }

  global.SLQR_DEMO_DATA = {
    createDemoState: createDemoState
  };
})(window);
