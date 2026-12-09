//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_enrolment_policy_dto.g.dart';

/// PublishEnrolmentPolicyDto
///
/// Properties:
/// * [organizationId] - School (organization) the draft policy belongs to
/// * [intentId] - Client intent id for this publication. A retry with the same intent returns the same published version with no second effect.
@BuiltValue()
abstract class PublishEnrolmentPolicyDto
    implements
        Built<PublishEnrolmentPolicyDto, PublishEnrolmentPolicyDtoBuilder> {
  /// School (organization) the draft policy belongs to
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Client intent id for this publication. A retry with the same intent returns the same published version with no second effect.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishEnrolmentPolicyDto._();

  factory PublishEnrolmentPolicyDto([
    void updates(PublishEnrolmentPolicyDtoBuilder b),
  ]) = _$PublishEnrolmentPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishEnrolmentPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishEnrolmentPolicyDto> get serializer =>
      _$PublishEnrolmentPolicyDtoSerializer();
}

class _$PublishEnrolmentPolicyDtoSerializer
    implements PrimitiveSerializer<PublishEnrolmentPolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishEnrolmentPolicyDto,
    _$PublishEnrolmentPolicyDto,
  ];

  @override
  final String wireName = r'PublishEnrolmentPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishEnrolmentPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishEnrolmentPolicyDto object, {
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
    required PublishEnrolmentPolicyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishEnrolmentPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishEnrolmentPolicyDtoBuilder();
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
