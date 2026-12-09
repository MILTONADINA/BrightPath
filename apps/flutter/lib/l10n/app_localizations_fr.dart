// gen-l10n's header-file option keeps the generated delegate list on the
// standalone design libraries without hand-editing generated output.
/// Native delegate sources are [GlobalMaterialLocalizations.delegate] and
/// [GlobalCupertinoLocalizations.delegate], shared by all generated locales.
library;

import 'package:brightpath/l10n/material_delegate.dart'
    as GlobalMaterialLocalizations;
import 'package:brightpath/l10n/cupertino_delegate.dart'
    as GlobalCupertinoLocalizations;

// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for French (`fr`).
class AppLocalizationsFr extends AppLocalizations {
  AppLocalizationsFr([String locale = 'fr']) : super(locale);

  @override
  String get appTitle => 'BrightPath';

  @override
  String get clinic => 'Infirmerie';

  @override
  String get schoolClinic => 'Infirmerie scolaire';

  @override
  String get worksOfflineSync =>
      'Fonctionne hors ligne — synchronisation à la connexion';

  @override
  String get todaysVisits => 'Visites du jour';

  @override
  String get viewAll => 'Tout afficher';

  @override
  String get noVisitsToday => 'Aucune visite enregistrée aujourd’hui.';

  @override
  String visitsToday(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count visites aujourd’hui',
      one: '1 visite aujourd’hui',
    );
    return '$_temp0';
  }

  @override
  String get goodMorning => 'Bonjour';

  @override
  String get goodAfternoon => 'Bon après-midi';

  @override
  String get goodEvening => 'Bonsoir';

  @override
  String get attendance => 'Présence';

  @override
  String get grades => 'Notes';

  @override
  String get failedLoadGrades => 'Impossible de charger les notes';

  @override
  String get noGradesAvailable => 'Aucune note disponible pour le moment';

  @override
  String get subjectFallback => 'Matière';

  @override
  String get messages => 'Messages';

  @override
  String get timetable => 'Emploi du temps';

  @override
  String get settings => 'Paramètres';

  @override
  String get offline => 'Hors ligne';

  @override
  String get syncPending => 'Synchronisation...';

  @override
  String get savedOffline => 'Sauvegardé hors ligne';

  @override
  String changesNeedReview(int count) {
    return '$count modifications à vérifier — une version serveur plus récente existe';
  }

  @override
  String get offlineChangesSync =>
      'Hors ligne — les modifications seront synchronisées à la connexion';

  @override
  String changesSyncing(int count) {
    return 'Synchronisation de $count modifications...';
  }

  @override
  String syncFailures(int count) {
    return '$count échecs de synchronisation';
  }

  @override
  String get allSynced => 'Tout est synchronisé';

  @override
  String get retry => 'Réessayer';

  @override
  String get cancel => 'Annuler';

  @override
  String get save => 'Enregistrer';

  @override
  String get search => 'Rechercher';

  @override
  String get noData => 'Aucune donnée disponible';

  @override
  String get dashboard => 'Tableau de bord';

  @override
  String get students => 'Élèves';

  @override
  String get teachers => 'Enseignants';

  @override
  String get parents => 'Parents';

  @override
  String get classes => 'Classes';

  @override
  String get subjects => 'Matières';

  @override
  String get fees => 'Frais';

  @override
  String studentFees(String name) {
    return '$name — Frais';
  }

  @override
  String get failedLoadFees => 'Impossible de charger les frais';

  @override
  String get noOutstandingFees => 'Aucun frais impayé';

  @override
  String get totalOutstanding => 'Total impayé';

  @override
  String get balanceDue => 'Solde dû';

  @override
  String get invoicePending => 'EN ATTENTE';

  @override
  String get invoicePartial => 'PARTIEL';

  @override
  String get invoiceOverdue => 'EN RETARD';

  @override
  String get invoicePaid => 'PAYÉ';

  @override
  String get reports => 'Rapports';

  @override
  String get notifications => 'Notifications';

  @override
  String get profile => 'Profil';

  @override
  String get logout => 'Se déconnecter';

  @override
  String get login => 'Se connecter';

  @override
  String get email => 'E-mail';

  @override
  String get password => 'Mot de passe';

  @override
  String get forgotPassword => 'Mot de passe oublié ?';

  @override
  String get welcome => 'Bienvenue';

  @override
  String get loading => 'Chargement...';

  @override
  String get error => 'Erreur';

  @override
  String get tryAgain => 'Réessayer';

  @override
  String get delete => 'Supprimer';

  @override
  String get edit => 'Modifier';

  @override
  String get add => 'Ajouter';

  @override
  String get confirm => 'Confirmer';

  @override
  String get close => 'Fermer';

  @override
  String get yes => 'Oui';

  @override
  String get no => 'Non';

  @override
  String get savedOfflineWillSync =>
      'Enregistré hors ligne — sera synchronisé dès la connexion';

  @override
  String get saving => 'Enregistrement...';

  @override
  String get failedLoadClasses => 'Impossible de charger les classes';

  @override
  String get failedLoadStudents => 'Impossible de charger les élèves';

  @override
  String get checkConnectionTryAgain =>
      'Vérifiez votre connexion et réessayez.';

  @override
  String todayDate(String date) {
    return 'Aujourd’hui — $date';
  }

  @override
  String capacityCount(int count) {
    return 'capacité $count';
  }

  @override
  String get done => 'Terminé';

  @override
  String get allPresent => 'Tous présents';

  @override
  String get present => 'Présent';

  @override
  String get absent => 'Absent';

  @override
  String get late => 'En retard';

  @override
  String get excused => 'Excusé';

  @override
  String attendanceCountSummary(int presentCount, int absentCount) {
    return '$presentCount présents · $absentCount absents';
  }

  @override
  String get saveAttendance => 'Enregistrer les présences';

  @override
  String get searchStudents => 'Rechercher des élèves...';

  @override
  String attendanceSavedSummary(int presentCount, int absentCount) {
    return 'Présences enregistrées — $presentCount présents, $absentCount absents';
  }

  @override
  String get undo => 'Annuler';

  @override
  String get failedSaveAttendance =>
      'Impossible d’enregistrer les présences. Vérifiez votre connexion et réessayez.';

  @override
  String get enterGrades => 'Saisir les notes';

  @override
  String enterGradesForClass(String className) {
    return 'Saisir les notes — $className';
  }

  @override
  String get gradesSavedOffline =>
      'Notes enregistrées hors ligne — elles seront synchronisées dès la connexion';

  @override
  String gradesSavedCount(int count) {
    return 'Notes enregistrées pour $count élèves';
  }

  @override
  String get failedSaveGrades => 'Impossible d’enregistrer les notes';

  @override
  String get selectClassAssessment =>
      'Sélectionnez une classe et une évaluation pour commencer';

  @override
  String get selectAssessment => 'Sélectionnez une évaluation';

  @override
  String get selectAssessmentLabel => 'Sélectionner une évaluation';

  @override
  String get noStudentsEnrolled => 'Aucun élève inscrit';

  @override
  String get selectClass => 'Sélectionner une classe';

  @override
  String get noAssessmentsForClass =>
      'Aucune évaluation trouvée pour cette classe';

  @override
  String assessmentOption(String name, String subject, int maxMarks) {
    return '$name (${subject}maximum : $maxMarks)';
  }

  @override
  String studentsGraded(int filledCount, int totalCount) {
    return '$filledCount élèves notés sur $totalCount';
  }

  @override
  String get saveGrades => 'Enregistrer les notes';

  @override
  String get addRemarks => 'Ajouter des remarques';

  @override
  String get gradeNotEntered => 'Non saisi';

  @override
  String get optionalRemarks => 'Remarques facultatives...';

  @override
  String get mondayShort => 'Lun';

  @override
  String get tuesdayShort => 'Mar';

  @override
  String get wednesdayShort => 'Mer';

  @override
  String get thursdayShort => 'Jeu';

  @override
  String get fridayShort => 'Ven';

  @override
  String get saturdayShort => 'Sam';

  @override
  String get sundayShort => 'Dim';

  @override
  String get failedLoadTimetable => 'Impossible de charger l’emploi du temps';

  @override
  String get noClassesScheduled => 'Aucun cours programmé';

  @override
  String get classFallback => 'Cours';

  @override
  String get logClinicVisit => 'Enregistrer une visite à l’infirmerie';

  @override
  String get studentRequired => 'Élève *';

  @override
  String get searchStudentHint => 'Rechercher par nom ou numéro d’admission';

  @override
  String get selectStudentFromList =>
      'Recherchez et sélectionnez un élève dans la liste';

  @override
  String get complaintRequiredLabel => 'Motif *';

  @override
  String get complaintRequired => 'Le motif est obligatoire';

  @override
  String get diagnosis => 'Diagnostic';

  @override
  String get treatment => 'Traitement';

  @override
  String get temperatureCelsius => 'Température (°C)';

  @override
  String get enterNumberCelsius => 'Saisissez un nombre (°C)';

  @override
  String get temperatureRange =>
      'La température doit être comprise entre 25 et 45 °C';

  @override
  String get status => 'Statut';

  @override
  String get returnToClass => 'Retourner en classe';

  @override
  String get saveVisit => 'Enregistrer la visite';

  @override
  String get underObservation => 'Sous observation';

  @override
  String get discharged => 'Sorti';

  @override
  String get admitted => 'Admis';

  @override
  String get referred => 'Orienté';

  @override
  String get clinicVisitSaved => 'Visite à l’infirmerie enregistrée';

  @override
  String get clinicVisits => 'Visites à l’infirmerie';

  @override
  String get logVisit => 'Enregistrer une visite';

  @override
  String get clinicVisit => 'Visite à l’infirmerie';

  @override
  String get noClinicVisits => 'Aucune visite pour le moment';

  @override
  String get logVisitHint =>
      'Touchez « Enregistrer une visite » pour noter la visite d’un élève.';

  @override
  String get syncFailed => 'Échec de la synchronisation';

  @override
  String get needsReview => 'À vérifier';

  @override
  String get pendingSync => 'Synchronisation en attente';

  @override
  String get couldNotSaveClinicVisit =>
      'Impossible d’enregistrer la visite. Vérifiez les informations et réessayez.';

  @override
  String get closeAttachment => 'Fermer';

  @override
  String get attachImage => 'Joindre une image';

  @override
  String get typeMessage => 'Écrire un message...';

  @override
  String get sendPhoto => 'Envoyer une photo';

  @override
  String get choosePhoto =>
      'Touchez la zone pour choisir une photo depuis l’appareil ou la photothèque.';

  @override
  String get noConversations => 'Aucune conversation';

  @override
  String get startConversationHint =>
      'Démarrez une conversation avec le bouton de rédaction';

  @override
  String get failedLoadConversations =>
      'Impossible de charger les conversations';

  @override
  String get couldNotLoadMessages =>
      'Impossible de charger les messages. Vérifiez votre connexion.';

  @override
  String get noMessages => 'Aucun message.\nEnvoyez le premier message !';

  @override
  String get couldNotSendMessage =>
      'Impossible d’envoyer le message. Conservez votre brouillon et réessayez.';

  @override
  String get conversation => 'Conversation';

  @override
  String get newConversation => 'Nouvelle conversation';

  @override
  String get selectConversation => 'Sélectionnez une conversation';

  @override
  String get conversationSavedOffline =>
      'Conversation enregistrée hors ligne — elle démarrera à la reconnexion';

  @override
  String get couldNotStartConversation =>
      'Impossible de démarrer la conversation';

  @override
  String get searchPeople => 'Rechercher des personnes';

  @override
  String get failedLoadPeople => 'Impossible de charger les personnes';

  @override
  String get noOneAvailable => 'Personne n’est disponible pour la messagerie';

  @override
  String get noMatches => 'Aucun résultat';

  @override
  String get payViaMpesa => 'Payer par M-Pesa';

  @override
  String get amountToPay => 'Montant à payer';

  @override
  String outstandingAmount(String amount) {
    return 'Solde dû : $amount';
  }

  @override
  String get wholeKesAmount => 'Montant entier en KES';

  @override
  String get partialPaymentHint => 'Vous pouvez effectuer un paiement partiel';

  @override
  String invoiceLabel(String number) {
    return 'Facture : $number';
  }

  @override
  String get mpesaPhoneNumber => 'Numéro de téléphone M-Pesa';

  @override
  String get kenyaPhoneFormat => 'Format : 254XXXXXXXXX (Kenya)';

  @override
  String get invalidKenyaPhone =>
      'Saisissez un numéro kényan valide (254XXXXXXXXX)';

  @override
  String get sendingToPhone => 'Envoi vers votre téléphone...';

  @override
  String payAmountViaMpesa(String amount) {
    return 'Payer $amount par M-Pesa';
  }

  @override
  String get mpesaPromptInstruction =>
      'Vous recevrez une demande M-Pesa sur votre téléphone. Saisissez votre code PIN pour terminer le paiement.';

  @override
  String get processingPayment => 'Traitement du paiement';

  @override
  String get paymentPending => 'Paiement en attente';

  @override
  String get paymentPendingHeadline => 'Paiement en attente';

  @override
  String get checkYourPhone => 'Consultez votre téléphone';

  @override
  String get mpesaUnknownPending =>
      'Nous n’avons pas pu confirmer le résultat final M-Pesa. Votre paiement reste en attente et peut être vérifié à nouveau.';

  @override
  String get mpesaPromptPendingInstruction =>
      'Une demande M-Pesa a été envoyée sur votre téléphone.\nSaisissez votre code PIN M-Pesa pour terminer le paiement.';

  @override
  String get pendingNotFailure =>
      'La confirmation reste en attente — ce n’est pas un échec.';

  @override
  String get waitingForConfirmation => 'En attente de confirmation...';

  @override
  String get checkStatus => 'Vérifier le statut';

  @override
  String get paymentSuccessful => 'Paiement réussi';

  @override
  String get paymentFailed => 'Échec du paiement';

  @override
  String get paymentReceived => 'Paiement reçu !';

  @override
  String get confirmationPending => 'Confirmation en attente';

  @override
  String receivedAmount(String amount) {
    return 'Reçu : $amount';
  }

  @override
  String balanceRemaining(String amount) {
    return 'Solde restant : $amount';
  }

  @override
  String get paidInFull => 'Entièrement payé';

  @override
  String receiptLabel(String number) {
    return 'Reçu : $number';
  }

  @override
  String get mpesaReceiptPending =>
      'M-Pesa n’a pas encore fourni les détails définitifs du reçu. Vérifiez à nouveau lorsque vous êtes connecté.';

  @override
  String get paymentCouldNotComplete =>
      'Le paiement n’a pas pu être effectué. Veuillez réessayer.';

  @override
  String get paymentTryAgain => 'Réessayer';

  @override
  String get backToHome => 'Retour à l’accueil';

  @override
  String maximumCharacters(int count) {
    return 'Maximum $count caractères';
  }

  @override
  String get invoiceUnavailable => 'Cette facture ne peut pas être payée.';

  @override
  String get mpesaKesOnly =>
      'M-Pesa est disponible uniquement pour les factures en KES.';

  @override
  String get belowWholeShilling =>
      'Le solde est inférieur au paiement minimum d’un shilling entier.';

  @override
  String get wholeKesOnly =>
      'M-Pesa accepte uniquement les montants entiers en KES.';

  @override
  String get positiveAmount => 'Saisissez un montant positif.';

  @override
  String get amountExceedsBalance =>
      'Le montant ne peut pas dépasser le solde restant.';

  @override
  String offlineLastSynced(String age) {
    return 'Hors ligne — dernière synchronisation $age';
  }

  @override
  String get justNow => 'à l’instant';

  @override
  String minutesAgo(int count) {
    return 'il y a $count min';
  }

  @override
  String hoursAgo(int count) {
    return 'il y a $count h';
  }

  @override
  String get selectClassToMarkAttendance =>
      'Sélectionnez une classe pour noter les présences';

  @override
  String get attendanceAlreadyMarked => 'Présences déjà enregistrées';

  @override
  String daysAgo(int count) {
    return 'il y a $count j';
  }

  @override
  String partialResultsNotice(int count) {
    return 'Affichage des $count premiers résultats. Il peut y en avoir d’autres.';
  }

  @override
  String get timetableNoPublishedVersion => 'No timetable published yet';

  @override
  String get timetableUnavailableTitle => 'Timetable unavailable';

  @override
  String get timetableUnavailableBody =>
      'This timetable is not available to you right now.';

  @override
  String get timetableLockedTitle => 'Timetable locked';

  @override
  String get timetableLockedBody =>
      'Your access to this timetable changed, so it was removed from this device.';

  @override
  String get timetableExpiredTitle => 'Expired - reconnect to refresh';

  @override
  String get timetableExpiredBody =>
      'This timetable expired offline. Connect to refresh.';

  @override
  String get timetableWithdrawnTitle => 'There is no current timetable';

  @override
  String timetableWithdrawnOn(String date) {
    return 'This timetable was withdrawn on $date.';
  }

  @override
  String timetableWithdrawalScheduled(String date) {
    return 'This timetable will be withdrawn on $date.';
  }

  @override
  String timetableReplacedOn(String date) {
    return 'This timetable was replaced on $date. You are seeing the new one.';
  }

  @override
  String timetableVersionLabel(int number, String timezone) {
    return 'Version $number · $timezone';
  }

  @override
  String timetablePublishedLabel(String timezone) {
    return 'Published timetable · $timezone';
  }

  @override
  String timetableLastUpdated(String age) {
    return 'Last updated $age';
  }

  @override
  String get timetableMayBeOutdated => 'This copy may be out of date.';

  @override
  String timetableDstNote(String date, String timezone) {
    return 'Clocks change on $date. Times shown are school time ($timezone).';
  }

  @override
  String timetableSlotSemantics(
      String subject, String room, String start, String end) {
    return '$subject, $room, $start to $end';
  }

  @override
  String timetableSlotSemanticsNoRoom(
      String subject, String start, String end) {
    return '$subject, $start to $end';
  }

  @override
  String get offlineSectionTitle => 'Works offline';

  @override
  String get offlineSectionIntro =>
      'Only the tasks listed here can be used without a connection.';

  @override
  String get offlineSectionEmpty =>
      'Nothing works offline in this release. Your work is saved only when you are connected.';

  @override
  String get offlineStatusReady => 'Ready';

  @override
  String offlineStatusQueued(int count) {
    return '$count waiting to sync';
  }

  @override
  String get offlineStatusNeedsAttention => 'Needs attention';

  @override
  String get offlineStatusNeedsConnection => 'Needs a connection to finish.';

  @override
  String get offlinePendingReconciliation =>
      'Pending reconciliation until the school\'s records confirm it.';

  @override
  String get offlineOperationAttendance => 'Attendance';

  @override
  String get offlineOperationGrades => 'Grades';

  @override
  String get offlineOperationClinicVisits => 'Clinic visits';

  @override
  String get offlineOperationSecurityRounds => 'Security rounds';

  @override
  String get offlineOperationIncidents => 'Incident reports';

  @override
  String get offlineOperationConversations => 'New conversations';

  @override
  String get offlineOperationMessages => 'Messages';

  @override
  String get offlineOperationFileUploads => 'File uploads';

  @override
  String get offlineOperationFeePayment => 'Fee payment';

  @override
  String get offlineOperationOther => 'School task';

  @override
  String get profileUnavailableTitle =>
      'This is not available for your school profile';

  @override
  String get profileUnavailableBody =>
      'Contact your administrator if you need it.';

  @override
  String get profileUnavailableContactAdmin => 'Contact your administrator';

  @override
  String get profileUnavailableGoHome => 'Go to home';

  @override
  String get profileUnavailableSemantics =>
      'Not available for your school profile';

  @override
  String get syncProfileUnavailableNote =>
      'Not available for your school profile. Your work is kept; it has not been saved.';

  @override
  String get offlineEntryLabel => 'Offline';

  @override
  String get offlineEntrySemantics => 'Open the Offline section';

  @override
  String get timetableLoading => 'Loading timetable';

  @override
  String get timetableSubjectFallback => 'Subject';

  @override
  String get timetableRoomFallback => 'Room';

  @override
  String get syncStatusSynchronized => 'All changes synced';

  @override
  String get syncStatusPending => 'Changes waiting to sync';

  @override
  String get syncStatusAttention => 'Changes need your attention';

  @override
  String get syncStatusUnreachable =>
      'Not synchronized: the BrightPath server is unreachable';

  @override
  String get syncStatusReview => 'Review';

  @override
  String syncStatusSemantics(String status) {
    return 'Sync status: $status';
  }

  @override
  String get syncConflictTitle => 'Sync conflict';

  @override
  String get syncConflictExplicit =>
      'These versions conflict. Both are kept until someone with current authority resolves the conflict.';

  @override
  String get syncConflictAuthoredVersion => 'Your version (authored)';

  @override
  String get syncConflictServerVersion => 'Server version';

  @override
  String get syncConflictNoServerVersion => 'No server version is recorded.';

  @override
  String get syncConflictStateOpen => 'Open conflict';

  @override
  String get syncConflictStateResolved =>
      'Resolved. Both versions are retained.';

  @override
  String get syncConflictKeepServer => 'Keep server version';

  @override
  String get syncConflictApplyAuthored => 'Apply my version';

  @override
  String get syncConflictNoGradePublish =>
      'Resolving never publishes a grade. A draft stays a draft.';

  @override
  String get syncConflictConfirmTitle => 'Resolve this conflict?';

  @override
  String syncConflictConfirmBody(int version) {
    return 'Both versions stay in the record. Resolution $version is recorded under your current authority.';
  }

  @override
  String get syncConflictResolved =>
      'Resolution recorded. Both versions are retained.';

  @override
  String get syncConflictStale =>
      'This conflict changed since you opened it. Review the latest version before resolving.';

  @override
  String get syncConflictForbidden =>
      'You no longer hold the authority to resolve this conflict.';

  @override
  String get syncConflictNotFound => 'Conflict not found.';

  @override
  String get syncConflictNotRecorded =>
      'Your choice was not recorded. Try again when the server is reachable.';

  @override
  String get syncConflictHistory => 'Resolution history';

  @override
  String get syncConflictLocalTitle => 'Conflicts on this device';

  @override
  String get syncConflictLocalEmpty => 'No conflicts on this device.';

  @override
  String syncConflictLocalKept(String table) {
    return 'Kept on this device and not sent ($table).';
  }

  @override
  String get syncConflictLocalNoServerId =>
      'The server conflict record for this change is not yet available on this device.';

  @override
  String get syncActionNotEnabled =>
      'This action is not enabled for this release.';

  @override
  String get syncRepairTitle => 'Sync repair';

  @override
  String syncRepairUnsyncedCount(int count) {
    return '$count unsynced changes on this device';
  }

  @override
  String syncRepairRecoveryPoint(String point) {
    return 'Recovery point: changes made on this device since $point are not on the server.';
  }

  @override
  String get syncRepairRecoveryPointNone =>
      'Recovery point: every change from this account has reached the server.';

  @override
  String get syncRepairRpoHeading => 'What can be recovered';

  @override
  String get syncRepairAttentionHeading => 'Needs attention';

  @override
  String get syncRepairNoAttention => 'Nothing needs attention.';

  @override
  String get syncRepairExport => 'Copy details';

  @override
  String get syncRepairExportDone => 'Details copied';

  @override
  String get syncRepairExportUnavailable => 'Details unavailable';

  @override
  String get syncRepairQuarantine => 'Quarantine';

  @override
  String get syncRepairReset => 'Delete failed changes';

  @override
  String get syncRepairResetWarningTitle => 'Delete unsynced changes?';

  @override
  String get syncRepairResetConfirm => 'Delete';

  @override
  String get syncRepairCancel => 'Cancel';

  @override
  String get logoutSyncFirst => 'Synchroniser d\'abord';

  @override
  String get syncRepairAdvisoryFailed =>
      'Nothing was deleted: the server did not acknowledge the reset.';

  @override
  String syncRepairDone(int count) {
    return '$count changes deleted from this device.';
  }

  @override
  String syncRepairLocked(int count) {
    return '$count changes belong to another account on this device. They stay locked and are never sent or deleted here.';
  }

  @override
  String get syncNextNone => 'Waiting to send';

  @override
  String get syncNextRetryWhenOnline =>
      'Will retry when the server is reachable';

  @override
  String get syncNextRetryLater => 'Will retry shortly';

  @override
  String get syncNextSignInAgain => 'Sign in again to send this change';

  @override
  String get syncNextReviewConflict => 'Review the conflict';

  @override
  String get syncNextReconcile =>
      'Checking whether the server received this change';

  @override
  String get syncNextCopyThenDiscard => 'Copy the details, then decide';

  @override
  String messageCustodyRetained(int count) {
    return '$count messages are saved on this device and not yet sent.';
  }

  @override
  String messageCustodyLocked(int count) {
    return '$count messages from another account on this device are locked. They are not shown, sent or deleted.';
  }

  @override
  String get messageCustodyOpenRepair => 'Open sync repair';

  @override
  String get payerTitle => 'Votre paiement';

  @override
  String get payerLoading => 'Chargement de votre paiement';

  @override
  String get payerFeeAmount => 'Montant des frais';

  @override
  String get payerPendingLabel => 'Rapprochement en attente';

  @override
  String get payerPendingGuidance =>
      'Nous vérifions ce paiement. Cela peut prendre quelques minutes. Ne payez pas à nouveau.';

  @override
  String get payerWaitingLabel => 'En attente du prestataire';

  @override
  String get payerWaitingGuidance =>
      'Ce paiement a été lancé et attend le prestataire. Ne payez pas à nouveau.';

  @override
  String get payerFailedLabel => 'Non abouti';

  @override
  String get payerFailedGuidance =>
      'Le prestataire indique que ce paiement n\'a pas abouti. Demandez au secrétariat de l\'école avant de payer à nouveau.';

  @override
  String get payerUnknownLabel => 'État indisponible';

  @override
  String get payerUnknownGuidance =>
      'Nous ne pouvons pas afficher cet état pour le moment. Ne payez pas à nouveau ; demandez au secrétariat de l\'école.';

  @override
  String get payerAlternativesTitle => 'Autres façons d\'obtenir de l\'aide';

  @override
  String get payerAlternativeOffice =>
      'Demandez au secrétariat de l\'école quelles autres façons de payer existent.';

  @override
  String get payerAlternativeHelp =>
      'Demandez de l\'aide à une personne du secrétariat. Vous n\'avez pas besoin de lire cet écran pour être aidé.';

  @override
  String get payerCheckAgain => 'Vérifier à nouveau';

  @override
  String get payerFinish => 'Terminer et effacer cet écran';

  @override
  String get payerClearedTitle => 'Cet écran est effacé';

  @override
  String get payerClearedBody =>
      'Rien de votre paiement n\'est conservé sur cet appareil.';

  @override
  String get payerAmountUnavailable => 'Montant indisponible';
}
