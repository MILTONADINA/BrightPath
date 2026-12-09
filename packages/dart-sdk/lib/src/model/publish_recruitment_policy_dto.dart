//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_recruitment_policy_dto.g.dart';

/// PublishRecruitmentPolicyDto
///
/// Properties:
/// * [intentId] - Client intent id; a replay returns the same publication.
@BuiltValue()
abstract class PublishRecruitmentPolicyDto
    implements
        Built<PublishRecruitmentPolicyDto, PublishRecruitmentPolicyDtoBuilder> {
  /// Client intent id; a replay returns the same publication.
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  PublishRecruitmentPolicyDto._();

  factory PublishRecruitmentPolicyDto([
    void updates(PublishRecruitmentPolicyDtoBuilder b),
  ]) = _$PublishRecruitmentPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishRecruitmentPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishRecruitmentPolicyDto> get serializer =>
      _$PublishRecruitmentPolicyDtoSerializer();
}

class _$PublishRecruitmentPolicyDtoSerializer
    implements PrimitiveSerializer<PublishRecruitmentPolicyDto> {
  @override
  final Iterable<Type> types = const [
    PublishRecruitmentPolicyDto,
    _$PublishRecruitmentPolicyDto,
  ];

  @override
  final String wireName = r'PublishRecruitmentPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishRecruitmentPolicyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishRecruitmentPolicyDto object, {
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
    required PublishRecruitmentPolicyDtoBuilder result,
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishRecruitmentPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishRecruitmentPolicyDtoBuilder();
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
