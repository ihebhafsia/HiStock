// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appName => 'HiStock';

  @override
  String get navHome => 'Accueil';

  @override
  String get navStock => 'Stock';

  @override
  String get navSales => 'Ventes';

  @override
  String get navReports => 'Rapports';

  @override
  String get navMore => 'Plus';

  @override
  String get scanAction => 'Scanner';

  @override
  String get foundationLabel => 'Aperçu de la fondation';

  @override
  String get homeTitle => 'Vue d’ensemble';

  @override
  String get homeDescription =>
      'Votre synthèse opérationnelle apparaîtra ici au fil du développement des modules HiStock.';

  @override
  String get stockTitle => 'Stock';

  @override
  String get stockDescription =>
      'Les soldes et mouvements de stock seront ajoutés lors d’une phase ultérieure.';

  @override
  String get salesTitle => 'Ventes';

  @override
  String get salesDescription =>
      'Les parcours de vente et d’encaissement ne font pas partie de la phase de fondation.';

  @override
  String get reportsTitle => 'Rapports';

  @override
  String get reportsDescription =>
      'Les analyses seront connectées lorsque les modules transactionnels seront fiables.';

  @override
  String get moreTitle => 'Plus';

  @override
  String get moreDescription =>
      'Les paramètres, l’équipe et les abonnements arriveront dans des phases dédiées.';

  @override
  String get scanTitle => 'Lecteur de codes-barres';

  @override
  String get scanDescription =>
      'Le scan est prévu pour la phase catalogue et n’est pas encore actif.';

  @override
  String get backAction => 'Retour';

  @override
  String get apiStatusTitle => 'État de l’API';

  @override
  String get apiStatusChecking => 'Vérification de l’API HiStock…';

  @override
  String get apiStatusConnected => 'API connectée';

  @override
  String get apiStatusUnavailable => 'API indisponible';

  @override
  String get apiStatusUnexpected => 'L’API a renvoyé un état inattendu.';

  @override
  String get apiStatusRetry => 'Réessayer';

  @override
  String get apiEndpointLabel => 'Point d’accès de développement';

  @override
  String get routeNotFoundTitle => 'Page introuvable';

  @override
  String get routeNotFoundDescription =>
      'Cette page est indisponible. Revenez à l’accueil HiStock.';

  @override
  String get returnHomeAction => 'Revenir à l’accueil';

  @override
  String get authLoginTitle => 'Se connecter à HiStock';

  @override
  String get authRegisterTitle => 'Créer votre compte';

  @override
  String get authEmail => 'Adresse e-mail';

  @override
  String get authPassword => 'Mot de passe';

  @override
  String get authFullName => 'Nom complet';

  @override
  String get authLoginAction => 'Se connecter';

  @override
  String get authRegisterAction => 'Créer un compte';

  @override
  String get authForgotPassword => 'Mot de passe oublié ?';

  @override
  String get authNoAccount => 'Nouveau sur HiStock ? Créer un compte';

  @override
  String get authHaveAccount => 'Vous avez déjà un compte ? Se connecter';

  @override
  String get authShowPassword => 'Afficher le mot de passe';

  @override
  String get authHidePassword => 'Masquer le mot de passe';

  @override
  String get authGenericError =>
      'Impossible de terminer cette action. Réessayez.';

  @override
  String get authVerificationRequired =>
      'Vérifiez votre adresse e-mail avant de vous connecter.';

  @override
  String get authResendVerification => 'Renvoyer l’e-mail de vérification';

  @override
  String get authVerifyTitle => 'Vérifiez votre adresse e-mail';

  @override
  String get authForgotTitle => 'Réinitialiser votre mot de passe';

  @override
  String get authResetTitle => 'Choisir un nouveau mot de passe';

  @override
  String get authProfileTitle => 'Votre profil';

  @override
  String get authSessionsTitle => 'Sessions actives';

  @override
  String get authLogoutAction => 'Se déconnecter';

  @override
  String get authLoading => 'Restauration de la session…';

  @override
  String get authSubmit => 'Continuer';

  @override
  String get authSessionCurrent => 'Cet appareil';

  @override
  String get authPasswordHint => 'Utilisez au moins 12 caractères.';

  @override
  String get authProfileAction => 'Profil';

  @override
  String get authSessionsAction => 'Gérer les sessions';

  @override
  String get authRegistrationSent =>
      'Si un compte éligible existe, les instructions de vérification seront envoyées.';

  @override
  String get authRecoverySent =>
      'Si un compte éligible existe, les instructions de réinitialisation seront envoyées.';

  @override
  String get authInvalidCredentials =>
      'L’adresse e-mail ou le mot de passe est incorrect.';

  @override
  String get authRateLimited => 'Trop de tentatives. Réessayez plus tard.';

  @override
  String get authNetworkError =>
      'Le service d’authentification est inaccessible.';

  @override
  String get authPasswordMismatch => 'Les mots de passe ne correspondent pas.';

  @override
  String get authEmailInvalid => 'Saisissez une adresse e-mail valide.';

  @override
  String get authNameInvalid => 'Saisissez au moins deux caractères.';

  @override
  String get authVerifySuccess =>
      'Votre adresse e-mail est vérifiée. Vous pouvez vous connecter.';

  @override
  String get authResetSuccess =>
      'Votre mot de passe a été réinitialisé. Connectez-vous avec le nouveau mot de passe.';

  @override
  String get authSaveAction => 'Enregistrer';

  @override
  String get authRevokeAction => 'Révoquer';

  @override
  String get authSignedOut => 'Vous êtes déconnecté.';

  @override
  String get authLogoutAll => 'Déconnecter tous les appareils';
}
