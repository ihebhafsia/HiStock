import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../app/router/app_routes.dart';
import '../../../core/localization/app_localizations_x.dart';
import '../../../core/widgets/async_state_view.dart';
import '../application/auth_controller.dart';
import '../application/auth_state.dart';
import 'auth_widgets.dart';

class SessionRestorationScreen extends ConsumerWidget {
  const SessionRestorationScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authControllerProvider).asData?.value;
    if (auth?.status == AuthStatus.error) {
      return AuthPageFrame(
        title: context.l10n.authLoading,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            authErrorBanner(context, authErrorText(context, auth)),
            FilledButton.icon(
              onPressed: () => ref.invalidate(authControllerProvider),
              icon: const Icon(Icons.refresh),
              label: Text(context.l10n.authSubmit),
            ),
          ],
        ),
      );
    }
    return Scaffold(body: AppLoadingView(message: context.l10n.authLoading));
  }
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _showPassword = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await ref
        .read(authControllerProvider.notifier)
        .login(email: _email.text, password: _password.text);
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider).asData?.value;
    final busy = state?.status == AuthStatus.authenticating;
    final verificationRequired =
        state?.status == AuthStatus.verificationRequired;
    final l10n = context.l10n;

    return AuthPageFrame(
      title: l10n.authLoginTitle,
      footer: TextButton(
        onPressed: () => context.go(AppRoute.register.path),
        child: Text(l10n.authNoAccount),
      ),
      child: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                key: const ValueKey('auth-email'),
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                autofillHints: const [
                  AutofillHints.username,
                  AutofillHints.email,
                ],
                autocorrect: false,
                enableSuggestions: false,
                decoration: InputDecoration(labelText: l10n.authEmail),
                validator: (value) => validateEmail(context, value),
              ),
              const SizedBox(height: 16),
              TextFormField(
                key: const ValueKey('auth-password'),
                controller: _password,
                obscureText: !_showPassword,
                textInputAction: TextInputAction.done,
                autofillHints: const [AutofillHints.password],
                decoration: InputDecoration(
                  labelText: l10n.authPassword,
                  suffixIcon: IconButton(
                    tooltip: _showPassword
                        ? l10n.authHidePassword
                        : l10n.authShowPassword,
                    onPressed: () =>
                        setState(() => _showPassword = !_showPassword),
                    icon: Icon(
                      _showPassword ? Icons.visibility_off : Icons.visibility,
                    ),
                  ),
                ),
                validator: (value) =>
                    (value?.isEmpty ?? true) ? l10n.authPassword : null,
                onFieldSubmitted: (_) => _submit(),
              ),
              const SizedBox(height: 8),
              Align(
                alignment: AlignmentDirectional.centerEnd,
                child: TextButton(
                  onPressed: () => context.go(AppRoute.forgotPassword.path),
                  child: Text(l10n.authForgotPassword),
                ),
              ),
              authErrorBanner(context, authErrorText(context, state)),
              if (verificationRequired) ...[
                Text(
                  l10n.authVerificationRequired,
                  key: const ValueKey('verification-required'),
                  textAlign: TextAlign.center,
                ),
                TextButton(
                  onPressed: () => context.go(
                    '${AppRoute.verifyEmail.path}?email=${Uri.encodeQueryComponent(state?.email ?? _email.text)}',
                  ),
                  child: Text(l10n.authResendVerification),
                ),
              ],
              const SizedBox(height: 8),
              FilledButton(
                key: const ValueKey('login-submit'),
                onPressed: busy ? null : _submit,
                child: busy
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(l10n.authLoginAction),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  bool _showPassword = false;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    await ref
        .read(authControllerProvider.notifier)
        .register(
          fullName: _name.text,
          email: _email.text,
          password: _password.text,
        );
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider).asData?.value;
    final busy = state?.status == AuthStatus.authenticating;
    final sent =
        state?.status == AuthStatus.verificationRequired &&
        state?.message != null;
    final l10n = context.l10n;

    return AuthPageFrame(
      title: l10n.authRegisterTitle,
      footer: TextButton(
        onPressed: () => context.go(AppRoute.login.path),
        child: Text(l10n.authHaveAccount),
      ),
      child: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _name,
                textCapitalization: TextCapitalization.words,
                autofillHints: const [AutofillHints.name],
                decoration: InputDecoration(labelText: l10n.authFullName),
                validator: (value) => validateFullName(context, value),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                autofillHints: const [
                  AutofillHints.newUsername,
                  AutofillHints.email,
                ],
                autocorrect: false,
                decoration: InputDecoration(labelText: l10n.authEmail),
                validator: (value) => validateEmail(context, value),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _password,
                obscureText: !_showPassword,
                autofillHints: const [AutofillHints.newPassword],
                decoration: InputDecoration(
                  labelText: l10n.authPassword,
                  helperText: l10n.authPasswordHint,
                  suffixIcon: IconButton(
                    tooltip: _showPassword
                        ? l10n.authHidePassword
                        : l10n.authShowPassword,
                    onPressed: () =>
                        setState(() => _showPassword = !_showPassword),
                    icon: Icon(
                      _showPassword ? Icons.visibility_off : Icons.visibility,
                    ),
                  ),
                ),
                validator: (value) => validatePassword(context, value),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _confirmation,
                obscureText: !_showPassword,
                autofillHints: const [AutofillHints.newPassword],
                decoration: InputDecoration(labelText: l10n.authPassword),
                validator: (value) =>
                    value != _password.text ? l10n.authPasswordMismatch : null,
              ),
              authErrorBanner(context, authErrorText(context, state)),
              if (sent)
                Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Text(
                    l10n.authRegistrationSent,
                    textAlign: TextAlign.center,
                  ),
                ),
              FilledButton(
                key: const ValueKey('register-submit'),
                onPressed: busy ? null : _submit,
                child: busy
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : Text(l10n.authRegisterAction),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class VerifyEmailScreen extends ConsumerStatefulWidget {
  const VerifyEmailScreen({this.token, this.email, super.key});
  final String? token;
  final String? email;

  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen> {
  final _token = TextEditingController();
  final _email = TextEditingController();
  bool _completed = false;
  bool _resent = false;

  @override
  void initState() {
    super.initState();
    _token.text = widget.token ?? '';
    _email.text = widget.email ?? '';
  }

  @override
  void dispose() {
    _token.dispose();
    _email.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider).asData?.value;
    final busy = state?.status == AuthStatus.authenticating;
    final l10n = context.l10n;
    return AuthPageFrame(
      title: l10n.authVerifyTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_completed) ...[
            Text(l10n.authVerifySuccess, key: const ValueKey('verify-success')),
            TextButton(
              onPressed: () => context.go(AppRoute.login.path),
              child: Text(l10n.authLoginAction),
            ),
          ] else ...[
            if (_token.text.isEmpty)
              TextField(
                controller: _token,
                decoration: InputDecoration(labelText: 'Verification token'),
                onChanged: (_) => setState(() {}),
              ),
            authErrorBanner(context, authErrorText(context, state)),
            FilledButton(
              onPressed: busy || _token.text.isEmpty
                  ? null
                  : () async {
                      await ref
                          .read(authControllerProvider.notifier)
                          .verifyEmail(_token.text);
                      if (mounted &&
                          ref
                                  .read(authControllerProvider)
                                  .asData
                                  ?.value
                                  .status !=
                              AuthStatus.error) {
                        setState(() => _completed = true);
                      }
                    },
              child: Text(l10n.authSubmit),
            ),
            const SizedBox(height: 16),
            TextField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              decoration: InputDecoration(labelText: l10n.authEmail),
              onChanged: (_) => setState(() {}),
            ),
            OutlinedButton(
              onPressed: busy || validateEmail(context, _email.text) != null
                  ? null
                  : () async {
                      await ref
                          .read(authControllerProvider.notifier)
                          .resendVerification(_email.text);
                      final result = ref
                          .read(authControllerProvider)
                          .asData
                          ?.value;
                      if (mounted &&
                          result?.status == AuthStatus.verificationRequired) {
                        setState(() => _resent = true);
                      }
                    },
              child: Text(l10n.authResendVerification),
            ),
            if (_resent) Text(l10n.authRegistrationSent),
          ],
        ],
      ),
    );
  }
}

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({this.initialEmail, super.key});
  final String? initialEmail;

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _email = TextEditingController(
    text: widget.initialEmail,
  );
  bool _submitted = false;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider).asData?.value;
    final busy = state?.status == AuthStatus.authenticating;
    final l10n = context.l10n;
    return AuthPageFrame(
      title: l10n.authForgotTitle,
      footer: TextButton(
        onPressed: () => context.go(AppRoute.login.path),
        child: Text(l10n.authHaveAccount),
      ),
      child: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              autofillHints: const [AutofillHints.email],
              decoration: InputDecoration(labelText: l10n.authEmail),
              validator: (value) => validateEmail(context, value),
            ),
            authErrorBanner(context, authErrorText(context, state)),
            if (_submitted)
              Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: Text(
                  l10n.authRecoverySent,
                  key: const ValueKey('recovery-sent'),
                ),
              ),
            FilledButton(
              onPressed: busy
                  ? null
                  : () async {
                      if (!_formKey.currentState!.validate()) return;
                      await ref
                          .read(authControllerProvider.notifier)
                          .forgotPassword(_email.text);
                      final result = ref
                          .read(authControllerProvider)
                          .asData
                          ?.value;
                      if (mounted && result?.status != AuthStatus.error) {
                        setState(() => _submitted = true);
                      }
                    },
              child: Text(l10n.authSubmit),
            ),
          ],
        ),
      ),
    );
  }
}

class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({this.token, super.key});
  final String? token;

  @override
  ConsumerState<ResetPasswordScreen> createState() =>
      _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  bool _completed = false;

  @override
  void dispose() {
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(authControllerProvider).asData?.value;
    final busy = state?.status == AuthStatus.authenticating;
    final l10n = context.l10n;
    return AuthPageFrame(
      title: l10n.authResetTitle,
      child: Form(
        key: _formKey,
        autovalidateMode: AutovalidateMode.onUserInteraction,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (widget.token == null || widget.token!.isEmpty)
              Text(l10n.authGenericError),
            TextFormField(
              controller: _password,
              obscureText: true,
              autofillHints: const [AutofillHints.newPassword],
              decoration: InputDecoration(
                labelText: l10n.authPassword,
                helperText: l10n.authPasswordHint,
              ),
              validator: (value) => validatePassword(context, value),
            ),
            const SizedBox(height: 16),
            TextFormField(
              controller: _confirmation,
              obscureText: true,
              decoration: InputDecoration(labelText: l10n.authPassword),
              validator: (value) =>
                  value != _password.text ? l10n.authPasswordMismatch : null,
            ),
            authErrorBanner(context, authErrorText(context, state)),
            if (_completed)
              Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(l10n.authResetSuccess),
                    TextButton(
                      onPressed: () => context.go(AppRoute.login.path),
                      child: Text(l10n.authLoginAction),
                    ),
                  ],
                ),
              ),
            FilledButton(
              onPressed: busy || widget.token == null || widget.token!.isEmpty
                  ? null
                  : () async {
                      if (!_formKey.currentState!.validate()) return;
                      await ref
                          .read(authControllerProvider.notifier)
                          .resetPassword(
                            token: widget.token!,
                            password: _password.text,
                          );
                      if (mounted &&
                          ref
                                  .read(authControllerProvider)
                                  .asData
                                  ?.value
                                  .status !=
                              AuthStatus.error) {
                        setState(() => _completed = true);
                      }
                    },
              child: Text(l10n.authSubmit),
            ),
          ],
        ),
      ),
    );
  }
}
