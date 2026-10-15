import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:histock_mobile/src/features/auth/application/auth_controller.dart';
import 'package:histock_mobile/src/features/auth/application/auth_state.dart';
import 'package:histock_mobile/src/features/auth/data/auth_models.dart';
import 'package:histock_mobile/src/features/organizations/application/organization_providers.dart';
import 'package:histock_mobile/src/features/organizations/data/organization_api.dart';
import 'package:histock_mobile/src/features/organizations/presentation/organization_screens.dart';

class FakeAuth extends AuthController {
  @override
  Future<AuthState> build() async => const AuthState(
    status: AuthStatus.authenticated,
    user: AuthUser(
      id: 'user-1',
      email: 'owner@example.test',
      fullName: 'Owner',
      emailVerified: true,
      status: 'ACTIVE',
    ),
  );
}

class FakeOrganizations extends OrganizationApi {
  FakeOrganizations() : super(Dio());
  int getCalls = 0;
  bool deny = false;
  final entries = <OrganizationSummary>[
    const OrganizationSummary(
      id: 'org-a',
      name: 'North Shop',
      slug: 'north',
      role: 'OWNER',
      country: 'TN',
      currency: 'TND',
      timezone: 'Africa/Tunis',
      email: null,
      phone: null,
      address: null,
      permissions: ['organization.read', 'members.read'],
    ),
    const OrganizationSummary(
      id: 'org-b',
      name: 'South Shop',
      slug: 'south',
      role: 'VIEWER',
      country: 'TN',
      currency: 'TND',
      timezone: 'Africa/Tunis',
      email: null,
      phone: null,
      address: null,
      permissions: ['organization.read'],
    ),
  ];

  @override
  Future<List<OrganizationSummary>> list() async => entries;
  @override
  Future<OrganizationSummary> get(String id) async {
    getCalls++;
    if (deny) throw StateError('Access denied');
    return entries.firstWhere((item) => item.id == id);
  }

  @override
  Future<OrganizationSummary> create({
    required String name,
    required String slug,
    required String country,
    required String currency,
    String? businessType,
  }) async {
    final created = OrganizationSummary(
      id: 'org-created',
      name: name,
      slug: slug,
      role: 'OWNER',
      country: country,
      currency: currency,
      timezone: 'Africa/Tunis',
      email: null,
      phone: null,
      address: null,
      permissions: ['organization.read'],
    );
    entries.add(created);
    return created;
  }
}

void main() {
  test('organization permissions are parsed from server response', () {
    final value = OrganizationSummary.fromJson({
      'id': 'one',
      'name': 'Shop',
      'slug': 'shop',
      'role': 'CASHIER',
      'permissions': ['organization.read', 'sales.create'],
    });
    expect(value.can('sales.create'), isTrue);
    expect(value.can('organization.update'), isFalse);
  });

  test(
    'switching validates membership and a failed switch keeps the previous tenant',
    () async {
      final api = FakeOrganizations();
      final container = ProviderContainer(
        overrides: [
          authControllerProvider.overrideWith(FakeAuth.new),
          organizationApiProvider.overrideWithValue(api),
        ],
      );
      addTearDown(container.dispose);
      await container.read(authControllerProvider.future);
      await container.read(activeOrganizationProvider.notifier).select('org-a');
      expect(container.read(activeOrganizationProvider), 'org-a');
      api.deny = true;
      await expectLater(
        container.read(activeOrganizationProvider.notifier).select('org-b'),
        throwsStateError,
      );
      expect(container.read(activeOrganizationProvider), 'org-a');
      expect(api.getCalls, 2);
    },
  );

  testWidgets(
    'selector shows server organizations and permission-aware dashboard hides team',
    (tester) async {
      final api = FakeOrganizations();
      final router = GoRouter(
        initialLocation: '/organizations',
        routes: [
          GoRoute(
            path: '/organizations',
            builder: (_, _) => const OrganizationSelectorScreen(),
          ),
          GoRoute(
            path: '/organizations/new',
            builder: (_, _) => const CreateOrganizationScreen(),
          ),
          GoRoute(
            path: '/organizations/:id',
            builder: (_, state) =>
                OrganizationDashboardScreen(id: state.pathParameters['id']!),
          ),
        ],
      );
      addTearDown(router.dispose);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            authControllerProvider.overrideWith(FakeAuth.new),
            organizationApiProvider.overrideWithValue(api),
          ],
          child: MaterialApp.router(routerConfig: router),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.text('North Shop'), findsOneWidget);
      expect(find.text('South Shop'), findsOneWidget);
      await tester.tap(find.text('South Shop'));
      await tester.pumpAndSettle();
      expect(find.text('Business settings'), findsOneWidget);
      expect(find.text('Team'), findsNothing);
    },
  );

  testWidgets('organization list supports Arabic directionality', (
    tester,
  ) async {
    final api = FakeOrganizations();
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authControllerProvider.overrideWith(FakeAuth.new),
          organizationApiProvider.overrideWithValue(api),
        ],
        child: const MaterialApp(
          locale: Locale('ar'),
          supportedLocales: [Locale('en'), Locale('ar')],
          localizationsDelegates: [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          home: OrganizationSelectorScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('المؤسسات'), findsOneWidget);
    expect(
      Directionality.of(tester.element(find.text('المؤسسات'))),
      TextDirection.rtl,
    );
  });
}
