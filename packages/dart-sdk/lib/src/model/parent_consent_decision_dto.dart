//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'parent_consent_decision_dto.g.dart';

/// ParentConsentDecisionDto
///
/// Properties:
/// * [studentId]
/// * [consentType]
/// * [granted]
@BuiltValue()
abstract class ParentConsentDecisionDto
    implements
        Built<ParentConsentDecisionDto, ParentConsentDecisionDtoBuilder> {
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  @BuiltValueField(wireName: r'consentType')
  String get consentType;

  @BuiltValueField(wireName: r'granted')
  bool get granted;

  ParentConsentDecisionDto._();

  factory ParentConsentDecisionDto([
    void updates(ParentConsentDecisionDtoBuilder b),
  ]) = _$ParentConsentDecisionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ParentConsentDecisionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ParentConsentDecisionDto> get serializer =>
      _$ParentConsentDecisionDtoSerializer();
}

class _$ParentConsentDecisionDtoSerializer
    implements PrimitiveSerializer<ParentConsentDecisionDto> {
  @override
  final Iterable<Type> types = const [
    ParentConsentDecisionDto,
    _$ParentConsentDecisionDto,
  ];

  @override
  final String wireName = r'ParentConsentDecisionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ParentConsentDecisionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'consentType';
    yield serializers.serialize(
      object.consentType,
      specifiedType: const FullType(String),
    );
    yield r'granted';
    yield serializers.serialize(
      object.granted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ParentConsentDecisionDto object, {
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
    required ParentConsentDecisionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'studentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.studentId = valueDes;
          break;
        case r'consentType':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.consentType = valueDes;
          break;
        case r'granted':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.granted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ParentConsentDecisionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ParentConsentDecisionDtoBuilder();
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
