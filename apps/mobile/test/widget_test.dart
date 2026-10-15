import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:histock_mobile/src/app/app.dart';
import 'package:histock_mobile/src/core/config/app_environment.dart';
import 'package:histock_mobile/src/core/config/app_preferences.dart';
import 'package:histock_mobile/src/core/network/api_health.dart';
import 'package:histock_mobile/src/core/network/network_providers.dart';
import 'package:histock_mobile/src/features/auth/application/auth_controller.dart';
import 'package:histock_mobile/src/features/auth/application/auth_state.dart';
import 'package:histock_mobile/src/features/auth/data/auth_models.dart';

Widget testApp({
  Locale? locale,
  ThemeMode themeMode = ThemeMode.light,
  bool authenticated = true,
}) {
  return ProviderScope(
    overrides: [
      appEnvironmentProvider.overrideWithValue(
        AppEnvironment.fromValues(flavorName: 'development'),
      ),
      appLocaleProvider.overrideWithValue(locale),
      appThemeModeProvider.overrideWithValue(themeMode),
      apiHealthProvider.overrideWith(
        (ref) async => const ApiHealth(status: 'ok'),
      ),
      authControllerProvider.overrideWith(
        () => FakeAuthController(authenticated: authenticated),
      ),
    ],
    child: const HiStockApp(),
  );
}

class FakeAuthController extends AuthController {
  FakeAuthController({required this.authenticated});

  final bool authenticated;

  @override
  Future<AuthState> build() async => AuthState(
    status: authenticated
        ? AuthStatus.authenticated
        : AuthStatus.unauthenticated,
    user: authenticated
        ? const AuthUser(
            id: 'test-user',
            email: 'test@example.test',
            fullName: 'Test User',
            emailVerified: true,
            status: 'ACTIVE',
          )
        : null,
  );
}

void main() {
  testWidgets('five destinations navigate and scan remains clearly planned', (
    tester,
  ) async {
    await tester.pumpWidget(testApp());
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('home-screen')), findsOneWidget);
    expect(find.byKey(const ValueKey('main-navigation-bar')), findsOneWidget);

    for (final destination in ['stock', 'sales', 'reports', 'more']) {
      await tester.tap(find.byKey(ValueKey('nav-$destination')));
      await tester.pumpAndSettle();
      expect(find.byKey(ValueKey('$destination-screen')), findsOneWidget);
    }

    await tester.tap(find.byKey(const ValueKey('scan-action')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('scanner-screen')), findsOneWidget);
    expect(find.textContaining('not active yet'), findsOneWidget);
  });

  testWidgets('wide layouts use rail navigation', (tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(testApp());
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('main-navigation-rail')), findsOneWidget);
    expect(find.byKey(const ValueKey('main-navigation-bar')), findsNothing);

    await tester.tap(find.text('Stock'));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('stock-screen')), findsOneWidget);
  });

  testWidgets('Arabic uses right-to-left layout', (tester) async {
    await tester.pumpWidget(testApp(locale: const Locale('ar')));
    await tester.pumpAndSettle();

    final element = tester.element(find.byKey(const ValueKey('home-screen')));
    expect(Directionality.of(element), TextDirection.rtl);
  });

  testWidgets('dark theme follows the selected mode', (tester) async {
    await tester.pumpWidget(testApp(themeMode: ThemeMode.dark));
    await tester.pumpAndSettle();

    final element = tester.element(find.byKey(const ValueKey('home-screen')));
    expect(Theme.of(element).brightness, Brightness.dark);
  });

  testWidgets('unauthenticated startup routes to login', (tester) async {
    await tester.pumpWidget(testApp(authenticated: false));
    await tester.pumpAndSettle();

    expect(find.text('Sign in to HiStock'), findsOneWidget);
    expect(find.byKey(const ValueKey('main-navigation-bar')), findsNothing);
  });

  testWidgets('login validates email without making a request', (tester) async {
    await tester.pumpWidget(testApp(authenticated: false));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const ValueKey('auth-email')),
      'not-an-email',
    );
    await tester.enterText(
      find.byKey(const ValueKey('auth-password')),
      'anything',
    );
    await tester.tap(find.byKey(const ValueKey('login-submit')));
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid email address.'), findsOneWidget);
  });
}
