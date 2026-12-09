//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_view_dto.g.dart';

/// PrivacyIncidentViewDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [state]
/// * [suspectedOrConfirmed]
/// * [scopeUncertain]
/// * [deadlineBasis]
/// * [deadlineState]
/// * [unresolvedItems]
/// * [open]
/// * [routeTo]
@BuiltValue()
abstract class PrivacyIncidentViewDto
    implements Built<PrivacyIncidentViewDto, PrivacyIncidentViewDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'state')
  PrivacyIncidentViewDtoStateEnum get state;
  // enum stateEnum {  REPORTED,  TRIAGE,  CONTAINMENT,  EVIDENCE,  ASSESSMENT,  NOTIFICATION_DECISION,  NOTIFIED,  RECOVERY,  CORRECTION,  CLOSED,  };

  @BuiltValueField(wireName: r'suspectedOrConfirmed')
  PrivacyIncidentViewDtoSuspectedOrConfirmedEnum get suspectedOrConfirmed;
  // enum suspectedOrConfirmedEnum {  SUSPECTED,  CONFIRMED,  };

  @BuiltValueField(wireName: r'scopeUncertain')
  bool get scopeUncertain;

  @BuiltValueField(wireName: r'deadlineBasis')
  String get deadlineBasis;

  @BuiltValueField(wireName: r'deadlineState')
  PrivacyIncidentViewDtoDeadlineStateEnum get deadlineState;
  // enum deadlineStateEnum {  UNDECIDED,  OPEN,  APPROACHING,  MISSED,  };

  @BuiltValueField(wireName: r'unresolvedItems')
  BuiltList<PrivacyIncidentViewDtoUnresolvedItemsEnum> get unresolvedItems;
  // enum unresolvedItemsEnum {  clock_origin,  scope,  evidence_integrity,  threshold_deadline,  recipients_content,  provider_dependency,  recovery,  exercise,  };

  @BuiltValueField(wireName: r'open')
  bool get open;

  @BuiltValueField(wireName: r'routeTo')
  PrivacyIncidentViewDtoRouteToEnum get routeTo;
  // enum routeToEnum {  COMPETENT_AUTHORITY,  };

  PrivacyIncidentViewDto._();

  factory PrivacyIncidentViewDto([
    void updates(PrivacyIncidentViewDtoBuilder b),
  ]) = _$PrivacyIncidentViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentViewDto> get serializer =>
      _$PrivacyIncidentViewDtoSerializer();
}

class _$PrivacyIncidentViewDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentViewDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentViewDto,
    _$PrivacyIncidentViewDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(PrivacyIncidentViewDtoStateEnum),
    );
    yield r'suspectedOrConfirmed';
    yield serializers.serialize(
      object.suspectedOrConfirmed,
      specifiedType: const FullType(
        PrivacyIncidentViewDtoSuspectedOrConfirmedEnum,
      ),
    );
    yield r'scopeUncertain';
    yield serializers.serialize(
      object.scopeUncertain,
      specifiedType: const FullType(bool),
    );
    yield r'deadlineBasis';
    yield serializers.serialize(
      object.deadlineBasis,
      specifiedType: const FullType(String),
    );
    yield r'deadlineState';
    yield serializers.serialize(
      object.deadlineState,
      specifiedType: const FullType(PrivacyIncidentViewDtoDeadlineStateEnum),
    );
    yield r'unresolvedItems';
    yield serializers.serialize(
      object.unresolvedItems,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyIncidentViewDtoUnresolvedItemsEnum),
      ]),
    );
    yield r'open';
    yield serializers.serialize(
      object.open,
      specifiedType: const FullType(bool),
    );
    yield r'routeTo';
    yield serializers.serialize(
      object.routeTo,
      specifiedType: const FullType(PrivacyIncidentViewDtoRouteToEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(
      serializers,
      object,
      specifiedType: specifiedType,
    ).toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required PrivacyIncidentViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentViewDtoStateEnum,
                    ),
                  )
                  as PrivacyIncidentViewDtoStateEnum;
          result.state = valueDes;
          break;
        case r'suspectedOrConfirmed':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentViewDtoSuspectedOrConfirmedEnum,
                    ),
                  )
                  as PrivacyIncidentViewDtoSuspectedOrConfirmedEnum;
          result.suspectedOrConfirmed = valueDes;
          break;
        case r'scopeUncertain':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.scopeUncertain = valueDes;
          break;
        case r'deadlineBasis':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.deadlineBasis = valueDes;
          break;
        case r'deadlineState':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentViewDtoDeadlineStateEnum,
                    ),
                  )
                  as PrivacyIncidentViewDtoDeadlineStateEnum;
          result.deadlineState = valueDes;
          break;
        case r'unresolvedItems':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PrivacyIncidentViewDtoUnresolvedItemsEnum),
                    ]),
                  )
                  as BuiltList<PrivacyIncidentViewDtoUnresolvedItemsEnum>;
          result.unresolvedItems.replace(valueDes);
          break;
        case r'open':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.open = valueDes;
          break;
        case r'routeTo':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentViewDtoRouteToEnum,
                    ),
                  )
                  as PrivacyIncidentViewDtoRouteToEnum;
          result.routeTo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentViewDtoBuilder();
    final serializedList = (serialized as Iterable<Object?>).toList();
    final unhandled = <Object?>[];
    _deserializeProperties(
      serializers,
      serialized,
      specifiedType: specifiedType,
      serializedList: serializedList,
      unhandled: unhandled,
      result: result,
    );
    return result.build();
  }
}

class PrivacyIncidentViewDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REPORTED')
  static const PrivacyIncidentViewDtoStateEnum REPORTED =
      _$privacyIncidentViewDtoStateEnum_REPORTED;
  @BuiltValueEnumConst(wireName: r'TRIAGE')
  static const PrivacyIncidentViewDtoStateEnum TRIAGE =
      _$privacyIncidentViewDtoStateEnum_TRIAGE;
  @BuiltValueEnumConst(wireName: r'CONTAINMENT')
  static const PrivacyIncidentViewDtoStateEnum CONTAINMENT =
      _$privacyIncidentViewDtoStateEnum_CONTAINMENT;
  @BuiltValueEnumConst(wireName: r'EVIDENCE')
  static const PrivacyIncidentViewDtoStateEnum EVIDENCE =
      _$privacyIncidentViewDtoStateEnum_EVIDENCE;
  @BuiltValueEnumConst(wireName: r'ASSESSMENT')
  static const PrivacyIncidentViewDtoStateEnum ASSESSMENT =
      _$privacyIncidentViewDtoStateEnum_ASSESSMENT;
  @BuiltValueEnumConst(wireName: r'NOTIFICATION_DECISION')
  static const PrivacyIncidentViewDtoStateEnum NOTIFICATION_DECISION =
      _$privacyIncidentViewDtoStateEnum_NOTIFICATION_DECISION;
  @BuiltValueEnumConst(wireName: r'NOTIFIED')
  static const PrivacyIncidentViewDtoStateEnum NOTIFIED =
      _$privacyIncidentViewDtoStateEnum_NOTIFIED;
  @BuiltValueEnumConst(wireName: r'RECOVERY')
  static const PrivacyIncidentViewDtoStateEnum RECOVERY =
      _$privacyIncidentViewDtoStateEnum_RECOVERY;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const PrivacyIncidentViewDtoStateEnum CORRECTION =
      _$privacyIncidentViewDtoStateEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PrivacyIncidentViewDtoStateEnum CLOSED =
      _$privacyIncidentViewDtoStateEnum_CLOSED;

  static Serializer<PrivacyIncidentViewDtoStateEnum> get serializer =>
      _$privacyIncidentViewDtoStateEnumSerializer;

  const PrivacyIncidentViewDtoStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentViewDtoStateEnum> get values =>
      _$privacyIncidentViewDtoStateEnumValues;
  static PrivacyIncidentViewDtoStateEnum valueOf(String name) =>
      _$privacyIncidentViewDtoStateEnumValueOf(name);
}

class PrivacyIncidentViewDtoSuspectedOrConfirmedEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'SUSPECTED')
  static const PrivacyIncidentViewDtoSuspectedOrConfirmedEnum SUSPECTED =
      _$privacyIncidentViewDtoSuspectedOrConfirmedEnum_SUSPECTED;
  @BuiltValueEnumConst(wireName: r'CONFIRMED')
  static const PrivacyIncidentViewDtoSuspectedOrConfirmedEnum CONFIRMED =
      _$privacyIncidentViewDtoSuspectedOrConfirmedEnum_CONFIRMED;

  static Serializer<PrivacyIncidentViewDtoSuspectedOrConfirmedEnum>
  get serializer => _$privacyIncidentViewDtoSuspectedOrConfirmedEnumSerializer;

  const PrivacyIncidentViewDtoSuspectedOrConfirmedEnum._(String name)
    : super(name);

  static BuiltSet<PrivacyIncidentViewDtoSuspectedOrConfirmedEnum> get values =>
      _$privacyIncidentViewDtoSuspectedOrConfirmedEnumValues;
  static PrivacyIncidentViewDtoSuspectedOrConfirmedEnum valueOf(String name) =>
      _$privacyIncidentViewDtoSuspectedOrConfirmedEnumValueOf(name);
}

class PrivacyIncidentViewDtoDeadlineStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'UNDECIDED')
  static const PrivacyIncidentViewDtoDeadlineStateEnum UNDECIDED =
      _$privacyIncidentViewDtoDeadlineStateEnum_UNDECIDED;
  @BuiltValueEnumConst(wireName: r'OPEN')
  static const PrivacyIncidentViewDtoDeadlineStateEnum OPEN =
      _$privacyIncidentViewDtoDeadlineStateEnum_OPEN;
  @BuiltValueEnumConst(wireName: r'APPROACHING')
  static const PrivacyIncidentViewDtoDeadlineStateEnum APPROACHING =
      _$privacyIncidentViewDtoDeadlineStateEnum_APPROACHING;
  @BuiltValueEnumConst(wireName: r'MISSED')
  static const PrivacyIncidentViewDtoDeadlineStateEnum MISSED =
      _$privacyIncidentViewDtoDeadlineStateEnum_MISSED;

  static Serializer<PrivacyIncidentViewDtoDeadlineStateEnum> get serializer =>
      _$privacyIncidentViewDtoDeadlineStateEnumSerializer;

  const PrivacyIncidentViewDtoDeadlineStateEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentViewDtoDeadlineStateEnum> get values =>
      _$privacyIncidentViewDtoDeadlineStateEnumValues;
  static PrivacyIncidentViewDtoDeadlineStateEnum valueOf(String name) =>
      _$privacyIncidentViewDtoDeadlineStateEnumValueOf(name);
}

class PrivacyIncidentViewDtoUnresolvedItemsEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'clock_origin')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum clockOrigin =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_clockOrigin;
  @BuiltValueEnumConst(wireName: r'scope')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum scope =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_scope;
  @BuiltValueEnumConst(wireName: r'evidence_integrity')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum evidenceIntegrity =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_evidenceIntegrity;
  @BuiltValueEnumConst(wireName: r'threshold_deadline')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum thresholdDeadline =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_thresholdDeadline;
  @BuiltValueEnumConst(wireName: r'recipients_content')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum recipientsContent =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_recipientsContent;
  @BuiltValueEnumConst(wireName: r'provider_dependency')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum providerDependency =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_providerDependency;
  @BuiltValueEnumConst(wireName: r'recovery')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum recovery =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_recovery;
  @BuiltValueEnumConst(wireName: r'exercise')
  static const PrivacyIncidentViewDtoUnresolvedItemsEnum exercise =
      _$privacyIncidentViewDtoUnresolvedItemsEnum_exercise;

  static Serializer<PrivacyIncidentViewDtoUnresolvedItemsEnum> get serializer =>
      _$privacyIncidentViewDtoUnresolvedItemsEnumSerializer;

  const PrivacyIncidentViewDtoUnresolvedItemsEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentViewDtoUnresolvedItemsEnum> get values =>
      _$privacyIncidentViewDtoUnresolvedItemsEnumValues;
  static PrivacyIncidentViewDtoUnresolvedItemsEnum valueOf(String name) =>
      _$privacyIncidentViewDtoUnresolvedItemsEnumValueOf(name);
}

class PrivacyIncidentViewDtoRouteToEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'COMPETENT_AUTHORITY')
  static const PrivacyIncidentViewDtoRouteToEnum COMPETENT_AUTHORITY =
      _$privacyIncidentViewDtoRouteToEnum_COMPETENT_AUTHORITY;

  static Serializer<PrivacyIncidentViewDtoRouteToEnum> get serializer =>
      _$privacyIncidentViewDtoRouteToEnumSerializer;

  const PrivacyIncidentViewDtoRouteToEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentViewDtoRouteToEnum> get values =>
      _$privacyIncidentViewDtoRouteToEnumValues;
  static PrivacyIncidentViewDtoRouteToEnum valueOf(String name) =>
      _$privacyIncidentViewDtoRouteToEnumValueOf(name);
}
