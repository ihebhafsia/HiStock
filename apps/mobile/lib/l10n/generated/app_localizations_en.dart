// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'HiStock';

  @override
  String get navHome => 'Home';

  @override
  String get navStock => 'Stock';

  @override
  String get navSales => 'Sales';

  @override
  String get navReports => 'Reports';

  @override
  String get navMore => 'More';

  @override
  String get scanAction => 'Scan';

  @override
  String get foundationLabel => 'Foundation preview';

  @override
  String get homeTitle => 'Business overview';

  @override
  String get homeDescription =>
      'Your operational snapshot will appear here as HiStock modules are delivered.';

  @override
  String get stockTitle => 'Stock';

  @override
  String get stockDescription =>
      'Inventory balances and stock movements will be introduced in a later phase.';

  @override
  String get salesTitle => 'Sales';

  @override
  String get salesDescription =>
      'Sales and checkout workflows are not part of the foundation phase.';

  @override
  String get reportsTitle => 'Reports';

  @override
  String get reportsDescription =>
      'Business analytics will be connected after transactional modules are reliable.';

  @override
  String get moreTitle => 'More';

  @override
  String get moreDescription =>
      'Business settings, team access, and subscriptions will arrive in dedicated phases.';

  @override
  String get scanTitle => 'Barcode scanner';

  @override
  String get scanDescription =>
      'Barcode scanning is planned for the product catalog phase and is not active yet.';

  @override
  String get backAction => 'Back';

  @override
  String get apiStatusTitle => 'API status';

  @override
  String get apiStatusChecking => 'Checking the HiStock API…';

  @override
  String get apiStatusConnected => 'API connected';

  @override
  String get apiStatusUnavailable => 'API unavailable';

  @override
  String get apiStatusUnexpected =>
      'The API returned an unexpected health response.';

  @override
  String get apiStatusRetry => 'Retry';

  @override
  String get apiEndpointLabel => 'Development endpoint';

  @override
  String get routeNotFoundTitle => 'Page not found';

  @override
  String get routeNotFoundDescription =>
      'This page is unavailable. Return to the HiStock home screen.';

  @override
  String get returnHomeAction => 'Return home';

  @override
  String get authLoginTitle => 'Sign in to HiStock';

  @override
  String get authRegisterTitle => 'Create your account';

  @override
  String get authEmail => 'Email address';

  @override
  String get authPassword => 'Password';

  @override
  String get authFullName => 'Full name';

  @override
  String get authLoginAction => 'Sign in';

  @override
  String get authRegisterAction => 'Create account';

  @override
  String get authForgotPassword => 'Forgot password?';

  @override
  String get authNoAccount => 'New to HiStock? Create an account';

  @override
  String get authHaveAccount => 'Already have an account? Sign in';

  @override
  String get authShowPassword => 'Show password';

  @override
  String get authHidePassword => 'Hide password';

  @override
  String get authGenericError =>
      'We could not complete that request. Please try again.';

  @override
  String get authVerificationRequired => 'Verify your email before signing in.';

  @override
  String get authResendVerification => 'Resend verification email';

  @override
  String get authVerifyTitle => 'Verify your email';

  @override
  String get authForgotTitle => 'Reset your password';

  @override
  String get authResetTitle => 'Choose a new password';

  @override
  String get authProfileTitle => 'Your profile';

  @override
  String get authSessionsTitle => 'Active sessions';

  @override
  String get authLogoutAction => 'Sign out';

  @override
  String get authLoading => 'Restoring your session…';

  @override
  String get authSubmit => 'Continue';

  @override
  String get authSessionCurrent => 'This device';

  @override
  String get authPasswordHint => 'Use at least 12 characters.';

  @override
  String get authProfileAction => 'Profile';

  @override
  String get authSessionsAction => 'Manage sessions';

  @override
  String get authRegistrationSent =>
      'If an eligible account exists, verification instructions will be sent.';

  @override
  String get authRecoverySent =>
      'If an eligible account exists, reset instructions will be sent.';

  @override
  String get authInvalidCredentials => 'Email or password is incorrect.';

  @override
  String get authRateLimited => 'Too many attempts. Try again later.';

  @override
  String get authNetworkError =>
      'The authentication service could not be reached.';

  @override
  String get authPasswordMismatch => 'Passwords do not match.';

  @override
  String get authEmailInvalid => 'Enter a valid email address.';

  @override
  String get authNameInvalid => 'Enter at least two characters.';

  @override
  String get authVerifySuccess =>
      'Your email is verified. You can sign in now.';

  @override
  String get authResetSuccess =>
      'Your password has been reset. Sign in with your new password.';

  @override
  String get authSaveAction => 'Save changes';

  @override
  String get authRevokeAction => 'Revoke';

  @override
  String get authSignedOut => 'You have been signed out.';

  @override
  String get authLogoutAll => 'Sign out all devices';
}
