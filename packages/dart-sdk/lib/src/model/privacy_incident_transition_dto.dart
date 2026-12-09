//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_transition_dto.g.dart';

/// PrivacyIncidentTransitionDto
///
/// Properties:
/// * [intentId]
/// * [to]
/// * [baseVersion] - Version the caller last read
/// * [reason]
/// * [evidenceDigest] - Digest of the evidence that verified the account, if any
@BuiltValue()
abstract class PrivacyIncidentTransitionDto
    implements
        Built<
          PrivacyIncidentTransitionDto,
          PrivacyIncidentTransitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'to')
  PrivacyIncidentTransitionDtoToEnum get to;
  // enum toEnum {  REPORTED,  TRIAGE,  CONTAINMENT,  EVIDENCE,  ASSESSMENT,  NOTIFICATION_DECISION,  NOTIFIED,  RECOVERY,  CORRECTION,  CLOSED,  };

  /// Version the caller last read
  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  @BuiltValueField(wireName: r'reason')
  String? get reason;

  /// Digest of the evidence that verified the account, if any
  @BuiltValueField(wireName: r'evidence_digest')
  String? get evidenceDigest;

  PrivacyIncidentTransitionDto._();

  factory PrivacyIncidentTransitionDto([
    void updates(PrivacyIncidentTransitionDtoBuilder b),
  ]) = _$PrivacyIncidentTransitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentTransitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentTransitionDto> get serializer =>
      _$PrivacyIncidentTransitionDtoSerializer();
}

class _$PrivacyIncidentTransitionDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentTransitionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentTransitionDto,
    _$PrivacyIncidentTransitionDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentTransitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentTransitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'to';
    yield serializers.serialize(
      object.to,
      specifiedType: const FullType(PrivacyIncidentTransitionDtoToEnum),
    );
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
    if (object.reason != null) {
      yield r'reason';
      yield serializers.serialize(
        object.reason,
        specifiedType: const FullType(String),
      );
    }
    if (object.evidenceDigest != null) {
      yield r'evidence_digest';
      yield serializers.serialize(
        object.evidenceDigest,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentTransitionDto object, {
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
    required PrivacyIncidentTransitionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentTransitionDtoToEnum,
                    ),
                  )
                  as PrivacyIncidentTransitionDtoToEnum;
          result.to = valueDes;
          break;
        case r'baseVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        case r'evidence_digest':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.evidenceDigest = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentTransitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentTransitionDtoBuilder();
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

class PrivacyIncidentTransitionDtoToEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'REPORTED')
  static const PrivacyIncidentTransitionDtoToEnum REPORTED =
      _$privacyIncidentTransitionDtoToEnum_REPORTED;
  @BuiltValueEnumConst(wireName: r'TRIAGE')
  static const PrivacyIncidentTransitionDtoToEnum TRIAGE =
      _$privacyIncidentTransitionDtoToEnum_TRIAGE;
  @BuiltValueEnumConst(wireName: r'CONTAINMENT')
  static const PrivacyIncidentTransitionDtoToEnum CONTAINMENT =
      _$privacyIncidentTransitionDtoToEnum_CONTAINMENT;
  @BuiltValueEnumConst(wireName: r'EVIDENCE')
  static const PrivacyIncidentTransitionDtoToEnum EVIDENCE =
      _$privacyIncidentTransitionDtoToEnum_EVIDENCE;
  @BuiltValueEnumConst(wireName: r'ASSESSMENT')
  static const PrivacyIncidentTransitionDtoToEnum ASSESSMENT =
      _$privacyIncidentTransitionDtoToEnum_ASSESSMENT;
  @BuiltValueEnumConst(wireName: r'NOTIFICATION_DECISION')
  static const PrivacyIncidentTransitionDtoToEnum NOTIFICATION_DECISION =
      _$privacyIncidentTransitionDtoToEnum_NOTIFICATION_DECISION;
  @BuiltValueEnumConst(wireName: r'NOTIFIED')
  static const PrivacyIncidentTransitionDtoToEnum NOTIFIED =
      _$privacyIncidentTransitionDtoToEnum_NOTIFIED;
  @BuiltValueEnumConst(wireName: r'RECOVERY')
  static const PrivacyIncidentTransitionDtoToEnum RECOVERY =
      _$privacyIncidentTransitionDtoToEnum_RECOVERY;
  @BuiltValueEnumConst(wireName: r'CORRECTION')
  static const PrivacyIncidentTransitionDtoToEnum CORRECTION =
      _$privacyIncidentTransitionDtoToEnum_CORRECTION;
  @BuiltValueEnumConst(wireName: r'CLOSED')
  static const PrivacyIncidentTransitionDtoToEnum CLOSED =
      _$privacyIncidentTransitionDtoToEnum_CLOSED;

  static Serializer<PrivacyIncidentTransitionDtoToEnum> get serializer =>
      _$privacyIncidentTransitionDtoToEnumSerializer;

  const PrivacyIncidentTransitionDtoToEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentTransitionDtoToEnum> get values =>
      _$privacyIncidentTransitionDtoToEnumValues;
  static PrivacyIncidentTransitionDtoToEnum valueOf(String name) =>
      _$privacyIncidentTransitionDtoToEnumValueOf(name);
}
