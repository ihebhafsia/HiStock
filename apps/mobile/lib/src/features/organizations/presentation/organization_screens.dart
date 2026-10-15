import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../auth/application/auth_controller.dart';
import '../application/organization_providers.dart';
import '../data/organization_api.dart';

String t(BuildContext context, String en, String fr, String ar) =>
    switch (Localizations.localeOf(context).languageCode) {
      'fr' => fr,
      'ar' => ar,
      _ => en,
    };

String errorText(Object error) {
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map<String, dynamic> && data['error'] is Map<String, dynamic>) {
      return (data['error'] as Map<String, dynamic>)['message'] as String? ??
          'Request failed';
    }
  }
  return 'Unable to connect. Check your connection and try again.';
}

void message(BuildContext context, String text) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
}

Widget asyncBody<T>(
  BuildContext context,
  AsyncValue<T> value,
  Widget Function(T) ready,
  VoidCallback retry,
) => value.when(
  loading: () => const Center(child: CircularProgressIndicator()),
  error: (error, _) => Center(
    child: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(errorText(error)),
        TextButton(
          onPressed: retry,
          child: Text(t(context, 'Retry', 'Réessayer', 'إعادة المحاولة')),
        ),
      ],
    ),
  ),
  data: ready,
);

class OrganizationSelectorScreen extends ConsumerWidget {
  const OrganizationSelectorScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final organizations = ref.watch(organizationsProvider);
    final activeId = ref.watch(activeOrganizationProvider);
    return Scaffold(
      appBar: AppBar(
        title: Text(t(context, 'Organizations', 'Organisations', 'المؤسسات')),
        actions: [
          IconButton(
            tooltip: t(
              context,
              'Accept invitation',
              'Accepter une invitation',
              'قبول دعوة',
            ),
            icon: const Icon(Icons.mark_email_read_outlined),
            onPressed: () => context.push('/invitations/accept'),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push('/organizations/new'),
        icon: const Icon(Icons.add_business),
        label: Text(t(context, 'Create', 'Créer', 'إنشاء')),
      ),
      body: asyncBody(
        context,
        organizations,
        (items) => RefreshIndicator(
          onRefresh: () => ref.refresh(organizationsProvider.future),
          child: items.isEmpty
              ? ListView(
                  children: [
                    const SizedBox(height: 100),
                    Center(
                      child: Text(
                        t(
                          context,
                          'Create your first organization',
                          'Créez votre première organisation',
                          'أنشئ مؤسستك الأولى',
                        ),
                      ),
                    ),
                  ],
                )
              : ListView.builder(
                  itemCount: items.length,
                  itemBuilder: (context, index) {
                    final org = items[index];
                    return Card(
                      child: ListTile(
                        leading: CircleAvatar(
                          child: Text(org.name.characters.first.toUpperCase()),
                        ),
                        title: Text(org.name),
                        subtitle: Text('${org.role} · ${org.currency}'),
                        trailing: activeId == org.id
                            ? const Icon(Icons.check_circle, color: Colors.teal)
                            : const Icon(Icons.chevron_right),
                        onTap: () async {
                          try {
                            await ref
                                .read(activeOrganizationProvider.notifier)
                                .select(org.id);
                            if (context.mounted) {
                              context.go('/organizations/${org.id}');
                            }
                          } catch (error) {
                            if (context.mounted) {
                              message(context, errorText(error));
                            }
                          }
                        },
                      ),
                    );
                  },
                ),
        ),
        () => ref.invalidate(organizationsProvider),
      ),
    );
  }
}

class AcceptOrganizationInvitationScreen extends ConsumerStatefulWidget {
  const AcceptOrganizationInvitationScreen({this.initialToken, super.key});
  final String? initialToken;
  @override
  ConsumerState<AcceptOrganizationInvitationScreen> createState() =>
      _AcceptOrganizationInvitationScreenState();
}

class _AcceptOrganizationInvitationScreenState
    extends ConsumerState<AcceptOrganizationInvitationScreen> {
  late final token = TextEditingController(text: widget.initialToken ?? '');
  bool busy = false;
  @override
  void dispose() {
    token.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        t(context, 'Accept invitation', 'Accepter une invitation', 'قبول دعوة'),
      ),
    ),
    body: ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Text(
          t(
            context,
            'Sign in with the invited email address, then enter your invitation token.',
            'Connectez-vous avec l’adresse invitée, puis saisissez le jeton.',
            'سجّل الدخول بالبريد المدعو ثم أدخل رمز الدعوة.',
          ),
        ),
        const SizedBox(height: 18),
        TextField(
          controller: token,
          decoration: InputDecoration(
            labelText: t(
              context,
              'Invitation token',
              'Jeton d’invitation',
              'رمز الدعوة',
            ),
          ),
        ),
        const SizedBox(height: 18),
        FilledButton(
          onPressed: busy
              ? null
              : () async {
                  if (token.text.trim().length < 32) {
                    message(
                      context,
                      t(
                        context,
                        'Enter a valid token',
                        'Saisissez un jeton valide',
                        'أدخل رمزًا صالحًا',
                      ),
                    );
                    return;
                  }
                  setState(() => busy = true);
                  try {
                    final organizationId = await ref
                        .read(organizationApiProvider)
                        .accept(token.text.trim());
                    ref.invalidate(organizationsProvider);
                    await ref
                        .read(activeOrganizationProvider.notifier)
                        .select(organizationId);
                    if (context.mounted) {
                      context.go('/organizations/$organizationId');
                    }
                  } catch (error) {
                    if (context.mounted) message(context, errorText(error));
                  } finally {
                    if (mounted) setState(() => busy = false);
                  }
                },
          child: Text(
            t(
              context,
              'Join organization',
              'Rejoindre l’organisation',
              'الانضمام إلى المؤسسة',
            ),
          ),
        ),
      ],
    ),
  );
}

class CreateOrganizationScreen extends ConsumerStatefulWidget {
  const CreateOrganizationScreen({super.key});
  @override
  ConsumerState<CreateOrganizationScreen> createState() =>
      _CreateOrganizationScreenState();
}

class _CreateOrganizationScreenState
    extends ConsumerState<CreateOrganizationScreen> {
  final formKey = GlobalKey<FormState>();
  final name = TextEditingController();
  final slug = TextEditingController();
  final businessType = TextEditingController();
  final country = TextEditingController(text: 'TN');
  final currency = TextEditingController(text: 'TND');
  bool saving = false;

  @override
  void dispose() {
    name.dispose();
    slug.dispose();
    businessType.dispose();
    country.dispose();
    currency.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (!formKey.currentState!.validate() || saving) return;
    setState(() => saving = true);
    try {
      final org = await ref
          .read(organizationApiProvider)
          .create(
            name: name.text,
            slug: slug.text,
            country: country.text,
            currency: currency.text,
            businessType: businessType.text,
          );
      ref.invalidate(organizationsProvider);
      await ref.read(activeOrganizationProvider.notifier).select(org.id);
      if (mounted) context.go('/organizations/${org.id}');
    } catch (error) {
      if (mounted) message(context, errorText(error));
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(
        t(
          context,
          'Create organization',
          'Créer une organisation',
          'إنشاء مؤسسة',
        ),
      ),
    ),
    body: Form(
      key: formKey,
      child: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          TextFormField(
            controller: name,
            decoration: InputDecoration(
              labelText: t(
                context,
                'Business name',
                'Nom de l’entreprise',
                'اسم المؤسسة',
              ),
            ),
            validator: (value) => (value?.trim().length ?? 0) < 2
                ? t(
                    context,
                    'Enter at least 2 characters',
                    'Saisissez au moins 2 caractères',
                    'أدخل حرفين على الأقل',
                  )
                : null,
          ),
          TextFormField(
            controller: slug,
            decoration: const InputDecoration(
              labelText: 'Slug (lowercase-words)',
            ),
            validator: (value) =>
                RegExp(r'^[a-z0-9]+(?:-[a-z0-9]+)*$').hasMatch(value ?? '')
                ? null
                : 'Use lowercase letters, numbers and hyphens',
          ),
          TextFormField(
            controller: businessType,
            decoration: InputDecoration(
              labelText: t(
                context,
                'Business type',
                'Type d’activité',
                'نوع النشاط',
              ),
            ),
          ),
          TextFormField(
            controller: country,
            decoration: InputDecoration(
              labelText: t(context, 'Country code', 'Code pays', 'رمز البلد'),
            ),
            validator: (value) => RegExp(r'^[A-Z]{2}$').hasMatch(value ?? '')
                ? null
                : 'Use a two-letter code',
          ),
          TextFormField(
            controller: currency,
            decoration: InputDecoration(
              labelText: t(
                context,
                'Currency code',
                'Code devise',
                'رمز العملة',
              ),
            ),
            validator: (value) => RegExp(r'^[A-Z]{3}$').hasMatch(value ?? '')
                ? null
                : 'Use a three-letter code',
          ),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: saving ? null : submit,
            child: Text(
              saving
                  ? t(context, 'Creating…', 'Création…', 'جارٍ الإنشاء…')
                  : t(
                      context,
                      'Create organization',
                      'Créer l’organisation',
                      'إنشاء المؤسسة',
                    ),
            ),
          ),
        ],
      ),
    ),
  );
}

class OrganizationDashboardScreen extends ConsumerWidget {
  const OrganizationDashboardScreen({required this.id, super.key});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: Text(t(context, 'Organization', 'Organisation', 'المؤسسة')),
      actions: [
        IconButton(
          tooltip: t(
            context,
            'Switch organization',
            'Changer d’organisation',
            'تغيير المؤسسة',
          ),
          onPressed: () => context.push('/organizations'),
          icon: const Icon(Icons.swap_horiz),
        ),
      ],
    ),
    body: asyncBody(
      context,
      ref.watch(organizationSettingsProvider(id)),
      (org) => ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(20),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    org.name,
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 8),
                  Text('${org.role} · ${org.country} · ${org.currency}'),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          if (org.can('products.read'))
            ListTile(
              leading: const Icon(Icons.inventory_2_outlined),
              title: Text(
                t(
                  context,
                  'Product catalog',
                  'Catalogue produits',
                  'كتالوج المنتجات',
                ),
              ),
              onTap: () => context.push('/organizations/$id/products'),
            ),
          ListTile(
            leading: const Icon(Icons.settings_outlined),
            title: Text(
              t(
                context,
                'Business settings',
                'Paramètres de l’entreprise',
                'إعدادات المؤسسة',
              ),
            ),
            onTap: () => context.push('/organizations/$id/settings'),
          ),
          if (org.can('members.read'))
            ListTile(
              leading: const Icon(Icons.groups_outlined),
              title: Text(t(context, 'Team', 'Équipe', 'الفريق')),
              onTap: () => context.push('/organizations/$id/team'),
            ),
          if (org.can('roles.read'))
            ListTile(
              leading: const Icon(Icons.admin_panel_settings_outlined),
              title: Text(
                t(
                  context,
                  'Roles and permissions',
                  'Rôles et autorisations',
                  'الأدوار والصلاحيات',
                ),
              ),
              onTap: () => context.push('/organizations/$id/roles'),
            ),
          if (org.can('audit.read'))
            ListTile(
              leading: const Icon(Icons.history),
              title: Text(t(context, 'Activity', 'Activité', 'النشاط')),
              onTap: () => context.push('/organizations/$id/activity'),
            ),
        ],
      ),
      () => ref.invalidate(organizationSettingsProvider(id)),
    ),
  );
}

class OrganizationSettingsScreen extends ConsumerStatefulWidget {
  const OrganizationSettingsScreen({required this.id, super.key});
  final String id;
  @override
  ConsumerState<OrganizationSettingsScreen> createState() =>
      _OrganizationSettingsScreenState();
}

class _OrganizationSettingsScreenState
    extends ConsumerState<OrganizationSettingsScreen> {
  final formKey = GlobalKey<FormState>();
  final name = TextEditingController();
  final email = TextEditingController();
  final phone = TextEditingController();
  final address = TextEditingController();
  final country = TextEditingController();
  final currency = TextEditingController();
  final timezone = TextEditingController();
  bool initialized = false;
  bool saving = false;
  @override
  void dispose() {
    name.dispose();
    email.dispose();
    phone.dispose();
    address.dispose();
    country.dispose();
    currency.dispose();
    timezone.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(t(context, 'Settings', 'Paramètres', 'الإعدادات')),
    ),
    body: asyncBody(
      context,
      ref.watch(organizationSettingsProvider(widget.id)),
      (org) {
        if (!initialized) {
          name.text = org.name;
          email.text = org.email ?? '';
          phone.text = org.phone ?? '';
          address.text = org.address ?? '';
          country.text = org.country;
          currency.text = org.currency;
          timezone.text = org.timezone;
          initialized = true;
        }
        return Form(
          key: formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              TextFormField(
                controller: name,
                enabled: org.can('organization.update'),
                decoration: InputDecoration(
                  labelText: t(
                    context,
                    'Business name',
                    'Nom de l’entreprise',
                    'اسم المؤسسة',
                  ),
                ),
                validator: (value) => (value?.trim().length ?? 0) < 2
                    ? 'Name is too short'
                    : null,
              ),
              TextFormField(
                controller: email,
                enabled: org.can('organization.update'),
                decoration: const InputDecoration(labelText: 'Email'),
              ),
              TextFormField(
                controller: phone,
                enabled: org.can('organization.update'),
                decoration: InputDecoration(
                  labelText: t(context, 'Phone', 'Téléphone', 'الهاتف'),
                ),
              ),
              TextFormField(
                controller: address,
                enabled: org.can('organization.update'),
                decoration: InputDecoration(
                  labelText: t(context, 'Address', 'Adresse', 'العنوان'),
                ),
              ),
              TextFormField(
                controller: country,
                enabled: org.can('organization.update'),
                decoration: InputDecoration(
                  labelText: t(
                    context,
                    'Country code',
                    'Code pays',
                    'رمز البلد',
                  ),
                ),
                validator: (value) =>
                    RegExp(r'^[A-Z]{2}$').hasMatch(value ?? '')
                    ? null
                    : 'Use a two-letter code',
              ),
              TextFormField(
                controller: currency,
                enabled: org.can('organization.update'),
                decoration: InputDecoration(
                  labelText: t(
                    context,
                    'Currency code',
                    'Code devise',
                    'رمز العملة',
                  ),
                ),
                validator: (value) =>
                    RegExp(r'^[A-Z]{3}$').hasMatch(value ?? '')
                    ? null
                    : 'Use a three-letter code',
              ),
              TextFormField(
                controller: timezone,
                enabled: org.can('organization.update'),
                decoration: InputDecoration(
                  labelText: t(
                    context,
                    'Timezone',
                    'Fuseau horaire',
                    'المنطقة الزمنية',
                  ),
                ),
              ),
              const SizedBox(height: 12),
              if (org.can('organization.update'))
                Padding(
                  padding: const EdgeInsets.only(top: 20),
                  child: FilledButton(
                    onPressed: saving
                        ? null
                        : () async {
                            if (!formKey.currentState!.validate()) return;
                            setState(() => saving = true);
                            try {
                              await ref
                                  .read(organizationApiProvider)
                                  .update(widget.id, {
                                    'name': name.text.trim(),
                                    'email': email.text.trim().isEmpty
                                        ? null
                                        : email.text.trim(),
                                    'phone': phone.text.trim().isEmpty
                                        ? null
                                        : phone.text.trim(),
                                    'address': address.text.trim().isEmpty
                                        ? null
                                        : address.text.trim(),
                                    'country': country.text.trim(),
                                    'currency': currency.text.trim(),
                                    'timezone': timezone.text.trim(),
                                  });
                              ref.invalidate(
                                organizationSettingsProvider(widget.id),
                              );
                              if (context.mounted) {
                                message(
                                  context,
                                  t(context, 'Saved', 'Enregistré', 'تم الحفظ'),
                                );
                              }
                            } catch (error) {
                              if (context.mounted) {
                                message(context, errorText(error));
                              }
                            } finally {
                              if (mounted) setState(() => saving = false);
                            }
                          },
                    child: Text(
                      t(
                        context,
                        'Save changes',
                        'Enregistrer',
                        'حفظ التغييرات',
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
      () => ref.invalidate(organizationSettingsProvider(widget.id)),
    ),
  );
}

class TeamScreen extends ConsumerWidget {
  const TeamScreen({required this.id, super.key});
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final org = ref.watch(organizationSettingsProvider(id));
    final currentUserId = ref
        .watch(authControllerProvider)
        .asData
        ?.value
        .user
        ?.id;
    return Scaffold(
      appBar: AppBar(
        title: Text(t(context, 'Team', 'Équipe', 'الفريق')),
        actions: [
          IconButton(
            tooltip: t(context, 'Invitations', 'Invitations', 'الدعوات'),
            onPressed: () => context.push('/organizations/$id/invitations'),
            icon: const Icon(Icons.mail_outline),
          ),
        ],
      ),
      floatingActionButton: org.asData?.value.can('members.invite') == true
          ? FloatingActionButton.extended(
              onPressed: () => showDialog<void>(
                context: context,
                builder: (dialogContext) => InviteDialog(id: id),
              ),
              icon: const Icon(Icons.person_add_alt_1),
              label: Text(t(context, 'Invite', 'Inviter', 'دعوة')),
            )
          : null,
      body: asyncBody(
        context,
        ref.watch(organizationMembersProvider(id)),
        (page) {
          final members = (page['items'] as List<dynamic>? ?? const [])
              .whereType<Map<String, dynamic>>()
              .toList();
          return RefreshIndicator(
            onRefresh: () =>
                ref.refresh(organizationMembersProvider(id).future),
            child: members.isEmpty
                ? ListView(
                    children: [
                      const SizedBox(height: 80),
                      Center(
                        child: Text(
                          t(
                            context,
                            'No team members',
                            'Aucun membre',
                            'لا يوجد أعضاء',
                          ),
                        ),
                      ),
                    ],
                  )
                : ListView.builder(
                    itemCount: members.length,
                    itemBuilder: (context, index) {
                      final member = members[index];
                      final user = member['user'] as Map<String, dynamic>;
                      final role = member['role'] as Map<String, dynamic>;
                      return ListTile(
                        title: Text(user['fullName'] as String),
                        subtitle: Text(
                          '${user['email']} · ${role['name']} · ${member['status']}',
                        ),
                        trailing:
                            org.asData?.value.can('members.update') == true &&
                                user['id'] != currentUserId &&
                                role['name'] != 'OWNER'
                            ? PopupMenuButton<String>(
                                onSelected: (action) async {
                                  try {
                                    if (action == 'role') {
                                      await showDialog<void>(
                                        context: context,
                                        builder: (_) => ChangeMemberRoleDialog(
                                          id: id,
                                          memberId: member['id'] as String,
                                          currentRoleId: role['id'] as String,
                                          actorRole:
                                              org.asData?.value.role ?? '',
                                        ),
                                      );
                                      return;
                                    }
                                    if (action == 'remove') {
                                      await ref
                                          .read(organizationApiProvider)
                                          .removeMember(
                                            id,
                                            member['id'] as String,
                                          );
                                    }
                                    if (action == 'status') {
                                      await ref
                                          .read(organizationApiProvider)
                                          .updateMember(
                                            id,
                                            member['id'] as String,
                                            {
                                              'status':
                                                  member['status'] == 'ACTIVE'
                                                  ? 'SUSPENDED'
                                                  : 'ACTIVE',
                                            },
                                          );
                                    }
                                    ref.invalidate(
                                      organizationMembersProvider(id),
                                    );
                                  } catch (error) {
                                    if (context.mounted) {
                                      message(context, errorText(error));
                                    }
                                  }
                                },
                                itemBuilder: (_) => [
                                  PopupMenuItem(
                                    value: 'role',
                                    child: Text(
                                      t(
                                        context,
                                        'Change role',
                                        'Changer le rôle',
                                        'تغيير الدور',
                                      ),
                                    ),
                                  ),
                                  PopupMenuItem(
                                    value: 'status',
                                    child: Text(
                                      t(
                                        context,
                                        member['status'] == 'ACTIVE'
                                            ? 'Suspend'
                                            : 'Restore',
                                        member['status'] == 'ACTIVE'
                                            ? 'Suspendre'
                                            : 'Rétablir',
                                        member['status'] == 'ACTIVE'
                                            ? 'تعليق'
                                            : 'إعادة التفعيل',
                                      ),
                                    ),
                                  ),
                                  if (org.asData?.value.can('members.remove') ==
                                      true)
                                    PopupMenuItem(
                                      value: 'remove',
                                      child: Text(
                                        t(
                                          context,
                                          'Remove',
                                          'Retirer',
                                          'إزالة',
                                        ),
                                      ),
                                    ),
                                ],
                              )
                            : null,
                      );
                    },
                  ),
          );
        },
        () => ref.invalidate(organizationMembersProvider(id)),
      ),
    );
  }
}

class ChangeMemberRoleDialog extends ConsumerStatefulWidget {
  const ChangeMemberRoleDialog({
    required this.id,
    required this.memberId,
    required this.currentRoleId,
    required this.actorRole,
    super.key,
  });
  final String id;
  final String memberId;
  final String currentRoleId;
  final String actorRole;
  @override
  ConsumerState<ChangeMemberRoleDialog> createState() =>
      _ChangeMemberRoleDialogState();
}

class _ChangeMemberRoleDialogState
    extends ConsumerState<ChangeMemberRoleDialog> {
  String? selected;
  bool busy = false;
  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(t(context, 'Change role', 'Changer le rôle', 'تغيير الدور')),
    content: asyncBody(
      context,
      ref.watch(rolesProvider(widget.id)),
      (data) {
        final roles = (data['items'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .where(
              (role) =>
                  role['name'] != 'OWNER' &&
                  (widget.actorRole == 'OWNER' || role['name'] != 'ADMIN'),
            )
            .toList();
        return DropdownButtonFormField<String>(
          initialValue: selected,
          hint: Text(
            t(context, 'Select role', 'Choisir un rôle', 'اختر الدور'),
          ),
          items: roles
              .map(
                (role) => DropdownMenuItem(
                  value: role['id'] as String,
                  child: Text(role['name'] as String),
                ),
              )
              .toList(),
          onChanged: (value) => setState(() => selected = value),
        );
      },
      () => ref.invalidate(rolesProvider(widget.id)),
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: Text(t(context, 'Cancel', 'Annuler', 'إلغاء')),
      ),
      FilledButton(
        onPressed: busy || selected == null || selected == widget.currentRoleId
            ? null
            : () async {
                setState(() => busy = true);
                try {
                  await ref.read(organizationApiProvider).updateMember(
                    widget.id,
                    widget.memberId,
                    {'roleId': selected},
                  );
                  ref.invalidate(organizationMembersProvider(widget.id));
                  if (context.mounted) Navigator.pop(context);
                } catch (error) {
                  if (context.mounted) message(context, errorText(error));
                } finally {
                  if (mounted) setState(() => busy = false);
                }
              },
        child: Text(t(context, 'Save', 'Enregistrer', 'حفظ')),
      ),
    ],
  );
}

class InviteDialog extends ConsumerStatefulWidget {
  const InviteDialog({required this.id, super.key});
  final String id;
  @override
  ConsumerState<InviteDialog> createState() => _InviteDialogState();
}

class _InviteDialogState extends ConsumerState<InviteDialog> {
  final email = TextEditingController();
  String? roleId;
  bool busy = false;
  @override
  void dispose() {
    email.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AlertDialog(
    title: Text(
      t(context, 'Invite employee', 'Inviter un employé', 'دعوة موظف'),
    ),
    content: Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        TextField(
          controller: email,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(labelText: 'Email'),
        ),
        asyncBody(
          context,
          ref.watch(rolesProvider(widget.id)),
          (data) {
            final roles = (data['items'] as List<dynamic>)
                .whereType<Map<String, dynamic>>()
                .where(
                  (role) => role['name'] != 'OWNER' && role['name'] != 'ADMIN',
                )
                .toList();
            return DropdownButtonFormField<String>(
              initialValue: roleId,
              hint: Text(t(context, 'Role', 'Rôle', 'الدور')),
              items: roles
                  .map(
                    (role) => DropdownMenuItem(
                      value: role['id'] as String,
                      child: Text(role['name'] as String),
                    ),
                  )
                  .toList(),
              onChanged: (value) => setState(() => roleId = value),
            );
          },
          () => ref.invalidate(rolesProvider(widget.id)),
        ),
      ],
    ),
    actions: [
      TextButton(
        onPressed: () => Navigator.pop(context),
        child: Text(t(context, 'Cancel', 'Annuler', 'إلغاء')),
      ),
      FilledButton(
        onPressed: busy
            ? null
            : () async {
                if (!RegExp(
                      r'^[^@\s]+@[^@\s]+\.[^@\s]+$',
                    ).hasMatch(email.text.trim()) ||
                    roleId == null) {
                  message(
                    context,
                    t(
                      context,
                      'Enter an email and role',
                      'Saisissez un e-mail et un rôle',
                      'أدخل البريد الإلكتروني والدور',
                    ),
                  );
                  return;
                }
                setState(() => busy = true);
                try {
                  await ref
                      .read(organizationApiProvider)
                      .invite(widget.id, email.text, roleId!);
                  ref.invalidate(organizationInvitationsProvider(widget.id));
                  if (context.mounted) {
                    Navigator.pop(context);
                    message(
                      context,
                      t(
                        context,
                        'Invitation queued',
                        'Invitation envoyée',
                        'تم إرسال الدعوة',
                      ),
                    );
                  }
                } catch (error) {
                  if (context.mounted) message(context, errorText(error));
                } finally {
                  if (mounted) setState(() => busy = false);
                }
              },
        child: Text(t(context, 'Send', 'Envoyer', 'إرسال')),
      ),
    ],
  );
}

class InvitationsScreen extends ConsumerStatefulWidget {
  const InvitationsScreen({required this.id, super.key});
  final String id;
  @override
  ConsumerState<InvitationsScreen> createState() => _InvitationsScreenState();
}

class _InvitationsScreenState extends ConsumerState<InvitationsScreen> {
  final token = TextEditingController();
  @override
  void dispose() {
    token.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(t(context, 'Invitations', 'Invitations', 'الدعوات')),
    ),
    body: Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Expanded(
                child: TextField(
                  controller: token,
                  decoration: InputDecoration(
                    labelText: t(
                      context,
                      'Invitation token',
                      'Jeton d’invitation',
                      'رمز الدعوة',
                    ),
                  ),
                ),
              ),
              IconButton(
                tooltip: t(context, 'Accept', 'Accepter', 'قبول'),
                onPressed: () async {
                  try {
                    await ref
                        .read(organizationApiProvider)
                        .accept(token.text.trim());
                    ref.invalidate(organizationsProvider);
                    if (context.mounted) {
                      message(
                        context,
                        t(
                          context,
                          'Invitation accepted',
                          'Invitation acceptée',
                          'تم قبول الدعوة',
                        ),
                      );
                    }
                  } catch (error) {
                    if (context.mounted) message(context, errorText(error));
                  }
                },
                icon: const Icon(Icons.check),
              ),
            ],
          ),
        ),
        Expanded(
          child: asyncBody(
            context,
            ref.watch(organizationInvitationsProvider(widget.id)),
            (page) {
              final items = (page['items'] as List<dynamic>? ?? const [])
                  .whereType<Map<String, dynamic>>()
                  .toList();
              return items.isEmpty
                  ? Center(
                      child: Text(
                        t(
                          context,
                          'No invitations',
                          'Aucune invitation',
                          'لا توجد دعوات',
                        ),
                      ),
                    )
                  : ListView.builder(
                      itemCount: items.length,
                      itemBuilder: (context, index) {
                        final item = items[index];
                        return ListTile(
                          title: Text(item['email'] as String),
                          subtitle: Text(
                            '${(item['role'] as Map<String, dynamic>)['name']} · ${item['status']}',
                          ),
                          trailing: item['status'] == 'PENDING'
                              ? Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    IconButton(
                                      tooltip: t(
                                        context,
                                        'Resend',
                                        'Renvoyer',
                                        'إعادة الإرسال',
                                      ),
                                      icon: const Icon(Icons.send_outlined),
                                      onPressed: () async {
                                        try {
                                          await ref
                                              .read(organizationApiProvider)
                                              .resend(
                                                widget.id,
                                                item['id'] as String,
                                              );
                                          ref.invalidate(
                                            organizationInvitationsProvider(
                                              widget.id,
                                            ),
                                          );
                                          if (context.mounted) {
                                            message(
                                              context,
                                              t(
                                                context,
                                                'Invitation resent',
                                                'Invitation renvoyée',
                                                'أُعيد إرسال الدعوة',
                                              ),
                                            );
                                          }
                                        } catch (error) {
                                          if (context.mounted) {
                                            message(context, errorText(error));
                                          }
                                        }
                                      },
                                    ),
                                    IconButton(
                                      tooltip: t(
                                        context,
                                        'Revoke',
                                        'Révoquer',
                                        'إلغاء',
                                      ),
                                      icon: const Icon(Icons.close),
                                      onPressed: () async {
                                        try {
                                          await ref
                                              .read(organizationApiProvider)
                                              .revoke(
                                                widget.id,
                                                item['id'] as String,
                                              );
                                          ref.invalidate(
                                            organizationInvitationsProvider(
                                              widget.id,
                                            ),
                                          );
                                        } catch (error) {
                                          if (context.mounted) {
                                            message(context, errorText(error));
                                          }
                                        }
                                      },
                                    ),
                                  ],
                                )
                              : null,
                        );
                      },
                    );
            },
            () => ref.invalidate(organizationInvitationsProvider(widget.id)),
          ),
        ),
      ],
    ),
  );
}

class RolesScreen extends ConsumerWidget {
  const RolesScreen({required this.id, super.key});
  final String id;
  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: Text(
        t(
          context,
          'Roles and permissions',
          'Rôles et autorisations',
          'الأدوار والصلاحيات',
        ),
      ),
    ),
    body: asyncBody(context, ref.watch(rolesProvider(id)), (data) {
      final roles = (data['items'] as List<dynamic>? ?? const [])
          .whereType<Map<String, dynamic>>()
          .toList();
      return ListView(
        children: roles.map((role) {
          final entries = (role['permissions'] as List<dynamic>? ?? const [])
              .whereType<Map<String, dynamic>>()
              .map(
                (entry) =>
                    (entry['permission'] as Map<String, dynamic>)['key']
                        as String,
              )
              .toList();
          return ExpansionTile(
            title: Text(role['name'] as String),
            subtitle: Text(role['description'] as String),
            children: entries
                .map((key) => ListTile(dense: true, title: Text(key)))
                .toList(),
          );
        }).toList(),
      );
    }, () => ref.invalidate(rolesProvider(id))),
  );
}

class ActivityScreen extends ConsumerStatefulWidget {
  const ActivityScreen({required this.id, super.key});
  final String id;
  @override
  ConsumerState<ActivityScreen> createState() => _ActivityScreenState();
}

class _ActivityScreenState extends ConsumerState<ActivityScreen> {
  int offset = 0;
  bool loadingMore = false;
  final List<Map<String, dynamic>> extra = [];
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(t(context, 'Activity', 'Activité', 'النشاط'))),
    body: asyncBody(
      context,
      ref.watch(auditLogsProvider(widget.id)),
      (data) {
        final base = (data['items'] as List<dynamic>? ?? const [])
            .whereType<Map<String, dynamic>>()
            .toList();
        final all = [...base, ...extra];
        final total = data['total'] as int? ?? 0;
        return RefreshIndicator(
          onRefresh: () async {
            offset = 0;
            extra.clear();
            ref.invalidate(auditLogsProvider(widget.id));
          },
          child: ListView(
            children: [
              if (all.isEmpty)
                Padding(
                  padding: const EdgeInsets.all(40),
                  child: Center(
                    child: Text(
                      t(
                        context,
                        'No activity yet',
                        'Aucune activité',
                        'لا يوجد نشاط بعد',
                      ),
                    ),
                  ),
                ),
              ...all.map(
                (event) => ListTile(
                  title: Text(event['action'] as String),
                  subtitle: Text(
                    '${event['entityType']} · ${event['createdAt']}',
                  ),
                ),
              ),
              if (all.length < total)
                TextButton(
                  onPressed: loadingMore
                      ? null
                      : () async {
                          setState(() => loadingMore = true);
                          try {
                            final page = await ref
                                .read(organizationApiProvider)
                                .auditLogs(
                                  widget.id,
                                  offset: base.length + extra.length,
                                );
                            if (mounted) {
                              setState(() {
                                extra.addAll(
                                  (page['items'] as List<dynamic>)
                                      .whereType<Map<String, dynamic>>(),
                                );
                                offset = base.length + extra.length;
                              });
                            }
                          } catch (error) {
                            if (context.mounted) {
                              message(context, errorText(error));
                            }
                          } finally {
                            if (mounted) setState(() => loadingMore = false);
                          }
                        },
                  child: Text(
                    t(context, 'Load more', 'Charger plus', 'تحميل المزيد'),
                  ),
                ),
            ],
          ),
        );
      },
      () => ref.invalidate(auditLogsProvider(widget.id)),
    ),
  );
}
