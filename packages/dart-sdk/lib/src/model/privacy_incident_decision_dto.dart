//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_decision_dto.g.dart';

/// PrivacyIncidentDecisionDto
///
/// Properties:
/// * [intentId]
/// * [authorityRef] - Competent authority reference
/// * [jurisdictionProfileVersion]
/// * [decision]
/// * [recipients] - Recipient references from the authority
/// * [contentRef]
/// * [baseVersion]
@BuiltValue()
abstract class PrivacyIncidentDecisionDto
    implements
        Built<PrivacyIncidentDecisionDto, PrivacyIncidentDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Competent authority reference
  @BuiltValueField(wireName: r'authority_ref')
  String get authorityRef;

  @BuiltValueField(wireName: r'jurisdiction_profile_version')
  String get jurisdictionProfileVersion;

  @BuiltValueField(wireName: r'decision')
  PrivacyIncidentDecisionDtoDecisionEnum get decision;
  // enum decisionEnum {  NOTIFY,  NO_NOTIFICATION_REQUIRED,  };

  /// Recipient references from the authority
  @BuiltValueField(wireName: r'recipients')
  BuiltList<String> get recipients;

  @BuiltValueField(wireName: r'content_ref')
  String? get contentRef;

  @BuiltValueField(wireName: r'baseVersion')
  num get baseVersion;

  PrivacyIncidentDecisionDto._();

  factory PrivacyIncidentDecisionDto([
    void updates(PrivacyIncidentDecisionDtoBuilder b),
  ]) = _$PrivacyIncidentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentDecisionDto> get serializer =>
      _$PrivacyIncidentDecisionDtoSerializer();
}

class _$PrivacyIncidentDecisionDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentDecisionDto,
    _$PrivacyIncidentDecisionDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'authority_ref';
    yield serializers.serialize(
      object.authorityRef,
      specifiedType: const FullType(String),
    );
    yield r'jurisdiction_profile_version';
    yield serializers.serialize(
      object.jurisdictionProfileVersion,
      specifiedType: const FullType(String),
    );
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(PrivacyIncidentDecisionDtoDecisionEnum),
    );
    yield r'recipients';
    yield serializers.serialize(
      object.recipients,
      specifiedType: const FullType(BuiltList, [FullType(String)]),
    );
    if (object.contentRef != null) {
      yield r'content_ref';
      yield serializers.serialize(
        object.contentRef,
        specifiedType: const FullType(String),
      );
    }
    yield r'baseVersion';
    yield serializers.serialize(
      object.baseVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentDecisionDto object, {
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
    required PrivacyIncidentDecisionDtoBuilder result,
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
        case r'authority_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.authorityRef = valueDes;
          break;
        case r'jurisdiction_profile_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.jurisdictionProfileVersion = valueDes;
          break;
        case r'decision':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PrivacyIncidentDecisionDtoDecisionEnum,
                    ),
                  )
                  as PrivacyIncidentDecisionDtoDecisionEnum;
          result.decision = valueDes;
          break;
        case r'recipients':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(String),
                    ]),
                  )
                  as BuiltList<String>;
          result.recipients.replace(valueDes);
          break;
        case r'content_ref':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.contentRef = valueDes;
          break;
        case r'baseVersion':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.baseVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentDecisionDtoBuilder();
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

class PrivacyIncidentDecisionDtoDecisionEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'NOTIFY')
  static const PrivacyIncidentDecisionDtoDecisionEnum NOTIFY =
      _$privacyIncidentDecisionDtoDecisionEnum_NOTIFY;
  @BuiltValueEnumConst(wireName: r'NO_NOTIFICATION_REQUIRED')
  static const PrivacyIncidentDecisionDtoDecisionEnum NO_NOTIFICATION_REQUIRED =
      _$privacyIncidentDecisionDtoDecisionEnum_NO_NOTIFICATION_REQUIRED;

  static Serializer<PrivacyIncidentDecisionDtoDecisionEnum> get serializer =>
      _$privacyIncidentDecisionDtoDecisionEnumSerializer;

  const PrivacyIncidentDecisionDtoDecisionEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentDecisionDtoDecisionEnum> get values =>
      _$privacyIncidentDecisionDtoDecisionEnumValues;
  static PrivacyIncidentDecisionDtoDecisionEnum valueOf(String name) =>
      _$privacyIncidentDecisionDtoDecisionEnumValueOf(name);
}
