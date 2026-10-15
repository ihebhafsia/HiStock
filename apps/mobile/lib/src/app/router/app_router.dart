import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/auth/application/auth_controller.dart';
import '../../features/auth/application/auth_state.dart';
import '../../features/auth/presentation/auth_screens.dart';
import '../../features/auth/presentation/profile_screen.dart';
import '../../features/auth/presentation/sessions_screen.dart';
import '../../features/catalog/presentation/catalog_scanner_screen.dart';
import '../../features/catalog/presentation/catalog_screens.dart';
import '../../features/dashboard/presentation/dashboard_screen.dart';
import '../../features/inventory/presentation/inventory_screen.dart';
import '../../features/organizations/presentation/organization_screens.dart';
import '../../features/reports/presentation/reports_screen.dart';
import '../../features/sales/presentation/sales_screen.dart';
import '../../features/scanner/presentation/scanner_placeholder_screen.dart';
import '../../features/settings/presentation/more_screen.dart';
import 'app_routes.dart';
import 'app_shell.dart';
import 'route_error_screen.dart';

final _rootNavigatorKey = GlobalKey<NavigatorState>(debugLabel: 'root');

final appRouterProvider = Provider<GoRouter>((ref) {
  ref.read(authControllerProvider);
  final authRefresh = _AuthRefreshListenable();
  ref.listen(authControllerProvider, (_, __) => authRefresh.refresh());
  ref.onDispose(authRefresh.dispose);

  final router = GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: AppRoute.splash.path,
    refreshListenable: authRefresh,
    redirect: (context, state) {
      final auth = ref.read(authControllerProvider).asData?.value;
      final path = state.uri.path;
      const publicPaths = {
        '/splash',
        '/login',
        '/register',
        '/verify-email',
        '/forgot-password',
        '/reset-password',
      };

      if (auth == null) return path == '/splash' ? null : AppRoute.splash.path;
      if (auth.status == AuthStatus.error) {
        if (publicPaths.contains(path)) return null;
        return AppRoute.login.path;
      }
      if (auth.isAuthenticated) {
        return publicPaths.contains(path) ? AppRoute.home.path : null;
      }
      if (path == AppRoute.splash.path) return AppRoute.login.path;
      if (!publicPaths.contains(path)) {
        return '${AppRoute.login.path}?redirect=${Uri.encodeComponent(state.uri.toString())}';
      }
      return null;
    },
    errorBuilder: (context, state) => const RouteErrorScreen(),
    routes: [
      GoRoute(
        path: AppRoute.splash.path,
        name: AppRoute.splash.name,
        builder: (context, state) => const SessionRestorationScreen(),
      ),
      GoRoute(
        path: AppRoute.login.path,
        name: AppRoute.login.name,
        builder: (context, state) => const LoginScreen(),
      ),
      GoRoute(
        path: AppRoute.register.path,
        name: AppRoute.register.name,
        builder: (context, state) => const RegisterScreen(),
      ),
      GoRoute(
        path: AppRoute.verifyEmail.path,
        name: AppRoute.verifyEmail.name,
        builder: (context, state) => VerifyEmailScreen(
          token: state.uri.queryParameters['token'],
          email: state.uri.queryParameters['email'],
        ),
      ),
      GoRoute(
        path: AppRoute.forgotPassword.path,
        name: AppRoute.forgotPassword.name,
        builder: (context, state) => ForgotPasswordScreen(
          initialEmail: state.uri.queryParameters['email'],
        ),
      ),
      GoRoute(
        path: AppRoute.resetPassword.path,
        name: AppRoute.resetPassword.name,
        builder: (context, state) =>
            ResetPasswordScreen(token: state.uri.queryParameters['token']),
      ),
      GoRoute(
        path: AppRoute.profile.path,
        name: AppRoute.profile.name,
        builder: (context, state) => const ProfileScreen(),
      ),
      GoRoute(
        path: AppRoute.sessions.path,
        name: AppRoute.sessions.name,
        builder: (context, state) => const SessionsScreen(),
      ),
      GoRoute(
        path: '/organizations',
        builder: (context, state) => const OrganizationSelectorScreen(),
      ),
      GoRoute(
        path: '/invitations/accept',
        builder: (context, state) => AcceptOrganizationInvitationScreen(
          initialToken: state.uri.queryParameters['token'],
        ),
      ),
      GoRoute(
        path: '/organizations/new',
        builder: (context, state) => const CreateOrganizationScreen(),
      ),
      GoRoute(
        path: '/organizations/:id',
        builder: (context, state) =>
            OrganizationDashboardScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/settings',
        builder: (context, state) =>
            OrganizationSettingsScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/team',
        builder: (context, state) =>
            TeamScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/invitations',
        builder: (context, state) =>
            InvitationsScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/roles',
        builder: (context, state) =>
            RolesScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/activity',
        builder: (context, state) =>
            ActivityScreen(id: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/products',
        builder: (context, state) =>
            CatalogScreen(org: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/products/new',
        builder: (context, state) => ProductFormScreen(
          org: state.pathParameters['id']!,
          initialBarcode: state.uri.queryParameters['barcode'],
        ),
      ),
      GoRoute(
        path: '/organizations/:id/products/scan',
        builder: (context, state) =>
            CatalogScannerScreen(org: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/organizations/:id/products/:productId',
        builder: (context, state) => ProductDetailsScreen(
          org: state.pathParameters['id']!,
          id: state.pathParameters['productId']!,
        ),
      ),
      GoRoute(
        path: '/organizations/:id/products/:productId/edit',
        builder: (context, state) => ProductFormScreen(
          org: state.pathParameters['id']!,
          id: state.pathParameters['productId']!,
        ),
      ),
      GoRoute(
        path: '/organizations/:id/categories',
        builder: (context, state) =>
            CategoriesScreen(org: state.pathParameters['id']!),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return AppShell(navigationShell: navigationShell);
        },
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoute.home.path,
                name: AppRoute.home.name,
                builder: (context, state) => const DashboardScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoute.stock.path,
                name: AppRoute.stock.name,
                builder: (context, state) => const InventoryScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoute.sales.path,
                name: AppRoute.sales.name,
                builder: (context, state) => const SalesScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoute.reports.path,
                name: AppRoute.reports.name,
                builder: (context, state) => const ReportsScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: AppRoute.more.path,
                name: AppRoute.more.name,
                builder: (context, state) => const MoreScreen(),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        parentNavigatorKey: _rootNavigatorKey,
        path: AppRoute.scanner.path,
        name: AppRoute.scanner.name,
        builder: (context, state) => const ScannerPlaceholderScreen(),
      ),
    ],
  );
  ref.onDispose(router.dispose);
  return router;
});

class _AuthRefreshListenable extends ChangeNotifier {
  void refresh() => notifyListeners();
}
