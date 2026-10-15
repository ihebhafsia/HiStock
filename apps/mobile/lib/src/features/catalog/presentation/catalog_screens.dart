import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../organizations/application/organization_providers.dart';
import '../application/catalog_providers.dart';
import '../data/catalog_api.dart';

String label(BuildContext context, String en, String fr, String ar) =>
    switch (Localizations.localeOf(context).languageCode) {
      'fr' => fr,
      'ar' => ar,
      _ => en,
    };

class CatalogScreen extends ConsumerStatefulWidget {
  const CatalogScreen({required this.org, super.key});
  final String org;
  @override
  ConsumerState<CatalogScreen> createState() => _CatalogScreenState();
}

class _CatalogScreenState extends ConsumerState<CatalogScreen> {
  final search = TextEditingController();
  Timer? debounce;
  String? status;
  int offset = 0;
  int total = 0;
  bool loading = true;
  String? error;
  List<Map<String, dynamic>> items = [];
  @override
  void initState() {
    super.initState();
    unawaited(Future.microtask(load));
  }

  @override
  void dispose() {
    debounce?.cancel();
    search.dispose();
    super.dispose();
  }

  Future<void> load({bool more = false}) async {
    if (ref.read(activeOrganizationProvider) != widget.org) {
      if (mounted) context.go('/organizations');
      return;
    }
    final next = more ? offset + items.length : 0;
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final page = await ref
          .read(catalogApiProvider)
          .products(
            widget.org,
            q: search.text.trim(),
            status: status,
            offset: next,
          );
      if (!mounted || ref.read(activeOrganizationProvider) != widget.org) {
        return;
      }
      final results = ((page['items'] as List<dynamic>?) ?? [])
          .whereType<Map<String, dynamic>>()
          .toList();
      setState(() {
        items = more ? [...items, ...results] : results;
        total = page['total'] as int? ?? 0;
        offset = 0;
        loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          loading = false;
          error = e.toString();
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final org = ref
        .watch(organizationSettingsProvider(widget.org))
        .asData
        ?.value;
    return Scaffold(
      appBar: AppBar(
        title: Text(label(context, 'Products', 'Produits', 'المنتجات')),
        actions: [
          IconButton(
            tooltip: 'Scan barcode',
            icon: const Icon(Icons.qr_code_scanner),
            onPressed: () =>
                context.push('/organizations/${widget.org}/products/scan'),
          ),
          IconButton(
            tooltip: label(context, 'Categories', 'Catégories', 'الفئات'),
            icon: const Icon(Icons.category_outlined),
            onPressed: () =>
                context.push('/organizations/${widget.org}/categories'),
          ),
        ],
      ),
      floatingActionButton: org?.can('products.create') == true
          ? FloatingActionButton.extended(
              onPressed: () async {
                await context.push('/organizations/${widget.org}/products/new');
                if (mounted) await load();
              },
              icon: const Icon(Icons.add),
              label: Text(
                label(context, 'Add product', 'Ajouter', 'إضافة منتج'),
              ),
            )
          : null,
      body: RefreshIndicator(
        onRefresh: load,
        child: ListView(
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: TextField(
                controller: search,
                decoration: InputDecoration(
                  prefixIcon: const Icon(Icons.search),
                  labelText: label(
                    context,
                    'Search name, SKU or barcode',
                    'Rechercher nom, SKU ou code-barres',
                    'بحث بالاسم أو الرمز',
                  ),
                  border: const OutlineInputBorder(),
                ),
                onChanged: (_) {
                  debounce?.cancel();
                  debounce = Timer(const Duration(milliseconds: 350), load);
                },
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: SegmentedButton<String>(
                segments: [
                  ButtonSegment(
                    value: 'ALL',
                    label: Text(label(context, 'All', 'Tous', 'الكل')),
                  ),
                  const ButtonSegment(value: 'ACTIVE', label: Text('Active')),
                  const ButtonSegment(value: 'DRAFT', label: Text('Draft')),
                  const ButtonSegment(
                    value: 'ARCHIVED',
                    label: Text('Archived'),
                  ),
                ],
                selected: {status ?? 'ALL'},
                onSelectionChanged: (value) {
                  setState(
                    () => status = value.first == 'ALL' ? null : value.first,
                  );
                  unawaited(load());
                },
              ),
            ),
            if (loading && items.isEmpty)
              const Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: CircularProgressIndicator()),
              ),
            if (error != null)
              ListTile(
                title: Text(
                  label(
                    context,
                    'Could not load products',
                    'Chargement impossible',
                    'تعذر تحميل المنتجات',
                  ),
                ),
                subtitle: Text(error!),
                trailing: IconButton(
                  onPressed: load,
                  icon: const Icon(Icons.refresh),
                ),
              ),
            if (!loading && error == null && items.isEmpty)
              Padding(
                padding: const EdgeInsets.all(48),
                child: Center(
                  child: Text(
                    label(
                      context,
                      'No products found',
                      'Aucun produit',
                      'لا توجد منتجات',
                    ),
                  ),
                ),
              ),
            for (final item in items)
              Card(
                margin: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                child: ListTile(
                  leading: const CircleAvatar(
                    child: Icon(Icons.inventory_2_outlined),
                  ),
                  title: Text(item['name'] as String? ?? ''),
                  subtitle: Text(
                    '${item['status']} · ${((item['variants'] as List<dynamic>?) ?? []).isEmpty ? '' : ((item['variants'] as List<dynamic>).first as Map<String, dynamic>)['sku']}',
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () async {
                    await context.push(
                      '/organizations/${widget.org}/products/${item['id']}',
                    );
                    if (mounted) await load();
                  },
                ),
              ),
            if (items.length < total)
              TextButton(
                onPressed: loading ? null : () => load(more: true),
                child: Text(
                  label(context, 'Load more', 'Voir plus', 'عرض المزيد'),
                ),
              ),
            if (loading && items.isNotEmpty)
              const Center(child: CircularProgressIndicator()),
          ],
        ),
      ),
    );
  }
}

class ProductDetailsScreen extends ConsumerStatefulWidget {
  const ProductDetailsScreen({required this.org, required this.id, super.key});
  final String org, id;
  @override
  ConsumerState<ProductDetailsScreen> createState() =>
      _ProductDetailsScreenState();
}

class _ProductDetailsScreenState extends ConsumerState<ProductDetailsScreen> {
  Map<String, dynamic>? product;
  String? error;
  @override
  void initState() {
    super.initState();
    unawaited(Future.microtask(load));
  }

  Future<void> load() async {
    try {
      final value = await ref
          .read(catalogApiProvider)
          .product(widget.org, widget.id);
      if (mounted) {
        setState(() {
          product = value;
          error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    }
  }

  @override
  Widget build(BuildContext context) {
    final org = ref
        .watch(organizationSettingsProvider(widget.org))
        .asData
        ?.value;
    return Scaffold(
      appBar: AppBar(
        title: Text(
          product?['name'] as String? ??
              label(context, 'Product', 'Produit', 'منتج'),
        ),
      ),
      body: product == null
          ? Center(
              child: error == null
                  ? const CircularProgressIndicator()
                  : Text(error!),
            )
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          product!['name'] as String,
                          style: Theme.of(context).textTheme.headlineSmall,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          '${product!['status']} · ${product!['productType']}',
                        ),
                        if (product!['description'] != null)
                          Text(product!['description'] as String),
                        if (product!['brand'] != null)
                          Text(product!['brand'] as String),
                      ],
                    ),
                  ),
                ),
                for (final raw
                    in (product!['variants'] as List<dynamic>? ?? []))
                  Builder(
                    builder: (context) {
                      final variant = raw as Map<String, dynamic>;
                      return Card(
                        child: ListTile(
                          title: Text(variant['name'] as String),
                          subtitle: Text(
                            'SKU ${variant['sku']} · ${variant['barcode'] ?? '—'}',
                          ),
                          trailing: Text(
                            '${variant['salePrice']} ${variant['currency']}',
                          ),
                        ),
                      );
                    },
                  ),
                if (org?.can('products.update') == true)
                  FilledButton.tonal(
                    onPressed: () async {
                      await context.push(
                        '/organizations/${widget.org}/products/${widget.id}/edit',
                      );
                      await load();
                    },
                    child: Text(label(context, 'Edit', 'Modifier', 'تعديل')),
                  ),
                if (org?.can('products.delete') == true &&
                    product!['status'] != 'ARCHIVED')
                  TextButton(
                    onPressed: () async {
                      await ref
                          .read(catalogApiProvider)
                          .archive(widget.org, widget.id);
                      await load();
                    },
                    child: Text(label(context, 'Archive', 'Archiver', 'أرشفة')),
                  ),
                if (org?.can('products.update') == true &&
                    product!['status'] == 'ARCHIVED')
                  TextButton(
                    onPressed: () async {
                      await ref
                          .read(catalogApiProvider)
                          .restore(widget.org, widget.id);
                      await load();
                    },
                    child: Text(
                      label(context, 'Restore', 'Restaurer', 'استعادة'),
                    ),
                  ),
              ],
            ),
    );
  }
}

class ProductFormScreen extends ConsumerStatefulWidget {
  const ProductFormScreen({
    required this.org,
    this.id,
    this.initialBarcode,
    super.key,
  });
  final String org;
  final String? id;
  final String? initialBarcode;
  @override
  ConsumerState<ProductFormScreen> createState() => _ProductFormScreenState();
}

class _ProductFormScreenState extends ConsumerState<ProductFormScreen> {
  late final Future<List<Map<String, dynamic>>> options;
  final form = GlobalKey<FormState>();
  final name = TextEditingController(),
      sku = TextEditingController(),
      barcode = TextEditingController(),
      price = TextEditingController(text: '0.000'),
      cost = TextEditingController(text: '0.000');
  String? unit, category;
  String type = 'SIMPLE', status = 'DRAFT';
  bool busy = false;
  String? error;
  @override
  void initState() {
    super.initState();
    barcode.text = widget.initialBarcode ?? '';
    final api = ref.read(catalogApiProvider);
    options = Future.wait([api.units(widget.org), api.categories(widget.org)]);
    if (widget.id != null) unawaited(Future.microtask(load));
  }

  Future<void> load() async {
    final product = await ref
        .read(catalogApiProvider)
        .product(widget.org, widget.id!);
    if (!mounted) return;
    setState(() {
      name.text = product['name'] as String;
      type = product['productType'] as String;
      status = product['status'] as String;
      unit = product['baseUnitId'] as String;
      category = product['categoryId'] as String?;
    });
  }

  @override
  void dispose() {
    for (final c in [name, sku, barcode, price, cost]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> save() async {
    if (!form.currentState!.validate() || unit == null || busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      final api = ref.read(catalogApiProvider);
      if (widget.id == null) {
        await api.create(widget.org, {
          'name': name.text.trim(),
          'productType': type,
          'status': status,
          'baseUnitId': unit,
          'categoryId': category,
          'trackInventory': type != 'SERVICE',
          'variant': {
            'name': 'Default',
            'sku': sku.text.trim(),
            'barcode': barcode.text.trim().isEmpty ? null : barcode.text.trim(),
            'salePrice': price.text.trim(),
            'referenceCost': cost.text.trim(),
          },
        });
      } else {
        await api.update(widget.org, widget.id!, {
          'name': name.text.trim(),
          'productType': type,
          'status': status,
          'baseUnitId': unit,
          'categoryId': category,
          'trackInventory': type != 'SERVICE',
        });
      }
      ref.invalidate(catalogProductsProvider(widget.org));
      if (mounted) context.pop();
    } catch (e) {
      if (mounted) setState(() => error = e.toString());
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(
          widget.id == null
              ? label(context, 'New product', 'Nouveau produit', 'منتج جديد')
              : label(
                  context,
                  'Edit product',
                  'Modifier le produit',
                  'تعديل المنتج',
                ),
        ),
      ),
      body: FutureBuilder<List<Map<String, dynamic>>>(
        future: options,
        builder: (context, snapshot) {
          if (!snapshot.hasData) {
            return Center(
              child: snapshot.hasError
                  ? Text('${snapshot.error}')
                  : const CircularProgressIndicator(),
            );
          }
          final units = (snapshot.data![0]['items'] as List<dynamic>)
              .cast<Map<String, dynamic>>();
          final categories = (snapshot.data![1]['items'] as List<dynamic>)
              .cast<Map<String, dynamic>>();
          unit ??= units.isNotEmpty ? units.first['id'] as String : null;
          return Form(
            key: form,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                TextFormField(
                  controller: name,
                  decoration: const InputDecoration(labelText: 'Name'),
                  validator: (v) =>
                      v == null || v.trim().isEmpty ? 'Name is required' : null,
                ),
                DropdownButtonFormField<String>(
                  initialValue: type,
                  items: const ['SIMPLE', 'VARIABLE', 'SERVICE']
                      .map((v) => DropdownMenuItem(value: v, child: Text(v)))
                      .toList(),
                  onChanged: (v) => setState(() => type = v!),
                  decoration: const InputDecoration(labelText: 'Type'),
                ),
                DropdownButtonFormField<String>(
                  initialValue: status,
                  items: const ['DRAFT', 'ACTIVE']
                      .map((v) => DropdownMenuItem(value: v, child: Text(v)))
                      .toList(),
                  onChanged: (v) => setState(() => status = v!),
                  decoration: const InputDecoration(labelText: 'Status'),
                ),
                DropdownButtonFormField<String>(
                  initialValue: unit,
                  items: units
                      .map(
                        (v) => DropdownMenuItem(
                          value: v['id'] as String,
                          child: Text('${v['name']} (${v['symbol']})'),
                        ),
                      )
                      .toList(),
                  onChanged: (v) => setState(() => unit = v),
                  decoration: const InputDecoration(labelText: 'Unit'),
                ),
                DropdownButtonFormField<String>(
                  initialValue: category,
                  items: [
                    const DropdownMenuItem<String>(
                      value: null,
                      child: Text('No category'),
                    ),
                    ...categories.map(
                      (v) => DropdownMenuItem(
                        value: v['id'] as String,
                        child: Text(v['name'] as String),
                      ),
                    ),
                  ],
                  onChanged: (v) => setState(() => category = v),
                  decoration: const InputDecoration(labelText: 'Category'),
                ),
                if (widget.id == null) ...[
                  TextFormField(
                    controller: sku,
                    decoration: const InputDecoration(labelText: 'SKU'),
                    validator: (v) => v == null || v.trim().isEmpty
                        ? 'SKU is required'
                        : null,
                  ),
                  TextFormField(
                    controller: barcode,
                    decoration: const InputDecoration(
                      labelText: 'Barcode (optional)',
                    ),
                  ),
                  TextFormField(
                    controller: price,
                    decoration: const InputDecoration(labelText: 'Sale price'),
                    keyboardType: TextInputType.number,
                  ),
                  TextFormField(
                    controller: cost,
                    decoration: const InputDecoration(
                      labelText: 'Reference cost',
                    ),
                    keyboardType: TextInputType.number,
                  ),
                ],
                if (error != null)
                  Text(
                    error!,
                    style: TextStyle(
                      color: Theme.of(context).colorScheme.error,
                    ),
                  ),
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: busy ? null : save,
                  child: Text(busy ? 'Saving…' : 'Save product'),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class CategoriesScreen extends ConsumerWidget {
  const CategoriesScreen({required this.org, super.key});
  final String org;
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final categories = ref.watch(catalogCategoriesProvider(org));
    final canManage =
        ref
            .watch(organizationSettingsProvider(org))
            .asData
            ?.value
            .can('categories.manage') ==
        true;
    return Scaffold(
      appBar: AppBar(
        title: Text(label(context, 'Categories', 'Catégories', 'الفئات')),
      ),
      floatingActionButton: canManage
          ? FloatingActionButton(
              onPressed: () async {
                final name = TextEditingController();
                final slug = TextEditingController();
                final ok = await showDialog<bool>(
                  context: context,
                  builder: (context) => AlertDialog(
                    title: const Text('New category'),
                    content: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        TextField(
                          controller: name,
                          decoration: const InputDecoration(labelText: 'Name'),
                        ),
                        TextField(
                          controller: slug,
                          decoration: const InputDecoration(labelText: 'Slug'),
                        ),
                      ],
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(context, false),
                        child: const Text('Cancel'),
                      ),
                      FilledButton(
                        onPressed: () => Navigator.pop(context, true),
                        child: const Text('Create'),
                      ),
                    ],
                  ),
                );
                if (ok == true) {
                  try {
                    await ref.read(catalogApiProvider).createCategory(org, {
                      'name': name.text.trim(),
                      'slug': slug.text.trim(),
                    });
                    ref.invalidate(catalogCategoriesProvider(org));
                  } catch (e) {
                    if (context.mounted) {
                      ScaffoldMessenger.of(
                        context,
                      ).showSnackBar(SnackBar(content: Text('$e')));
                    }
                  }
                }
                name.dispose();
                slug.dispose();
              },
              child: const Icon(Icons.add),
            )
          : null,
      body: categories.when(
        data: (page) {
          final items = (page['items'] as List<dynamic>)
              .cast<Map<String, dynamic>>();
          return RefreshIndicator(
            onRefresh: () async =>
                ref.invalidate(catalogCategoriesProvider(org)),
            child: ListView(
              children: [
                if (items.isEmpty)
                  const ListTile(title: Text('No categories yet')),
                for (final item in items)
                  ListTile(
                    title: Text(item['name'] as String),
                    subtitle: Text(item['slug'] as String),
                    trailing: canManage
                        ? IconButton(
                            icon: const Icon(Icons.archive_outlined),
                            onPressed: () async {
                              try {
                                await ref
                                    .read(catalogApiProvider)
                                    .archiveCategory(org, item['id'] as String);
                                ref.invalidate(catalogCategoriesProvider(org));
                              } catch (e) {
                                if (context.mounted) {
                                  ScaffoldMessenger.of(
                                    context,
                                  ).showSnackBar(SnackBar(content: Text('$e')));
                                }
                              }
                            },
                          )
                        : null,
                  ),
              ],
            ),
          );
        },
        error: (e, _) => Center(child: Text('$e')),
        loading: () => const Center(child: CircularProgressIndicator()),
      ),
    );
  }
}
