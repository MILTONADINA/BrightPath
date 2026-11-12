//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'ict_ticket_escalation_class.g.dart';

class IctTicketEscalationClass extends EnumClass {
  /// Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
  @BuiltValueEnumConst(wireName: r'NONE')
  static const IctTicketEscalationClass NONE = _$NONE;

  /// Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
  @BuiltValueEnumConst(wireName: r'IDENTITY_RECOVERY_REQUEST')
  static const IctTicketEscalationClass IDENTITY_RECOVERY_REQUEST =
      _$IDENTITY_RECOVERY_REQUEST;

  /// Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
  @BuiltValueEnumConst(wireName: r'IMPERSONATION_REQUEST')
  static const IctTicketEscalationClass IMPERSONATION_REQUEST =
      _$IMPERSONATION_REQUEST;

  /// Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
  @BuiltValueEnumConst(wireName: r'PRODUCTION_ACCESS_REQUEST')
  static const IctTicketEscalationClass PRODUCTION_ACCESS_REQUEST =
      _$PRODUCTION_ACCESS_REQUEST;

  /// Incident-only classification. A non-NONE value never routes to recovery, impersonation or production access.
  @BuiltValueEnumConst(wireName: r'SECRET_REQUEST')
  static const IctTicketEscalationClass SECRET_REQUEST = _$SECRET_REQUEST;

  static Serializer<IctTicketEscalationClass> get serializer =>
      _$ictTicketEscalationClassSerializer;

  const IctTicketEscalationClass._(String name) : super(name);

  static BuiltSet<IctTicketEscalationClass> get values => _$values;
  static IctTicketEscalationClass valueOf(String name) => _$valueOf(name);
}

/// Optionally, enum_class can generate a mixin to go with your enum for use
/// with Angular. It exposes your enum constants as getters. So, if you mix it
/// in to your Dart component class, the values become available to the
/// corresponding Angular template.
///
/// Trigger mixin generation by writing a line like this one next to your enum.
abstract class IctTicketEscalationClassMixin = Object
    with _$IctTicketEscalationClassMixin;
