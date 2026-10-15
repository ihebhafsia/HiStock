enum AppRoute {
  splash(name: 'splash', path: '/splash'),
  login(name: 'login', path: '/login'),
  register(name: 'register', path: '/register'),
  verifyEmail(name: 'verify-email', path: '/verify-email'),
  forgotPassword(name: 'forgot-password', path: '/forgot-password'),
  resetPassword(name: 'reset-password', path: '/reset-password'),
  profile(name: 'profile', path: '/profile'),
  sessions(name: 'sessions', path: '/sessions'),
  home(name: 'home', path: '/'),
  stock(name: 'stock', path: '/stock'),
  sales(name: 'sales', path: '/sales'),
  reports(name: 'reports', path: '/reports'),
  more(name: 'more', path: '/more'),
  scanner(name: 'scanner', path: '/scanner');

  const AppRoute({required this.name, required this.path});

  final String name;
  final String path;
}
