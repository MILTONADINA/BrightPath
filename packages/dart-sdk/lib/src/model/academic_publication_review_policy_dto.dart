//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'academic_publication_review_policy_dto.g.dart';

/// AcademicPublicationReviewPolicyDto
///
/// Properties:
/// * [id]
/// * [version]
/// * [moderationRequired]
@BuiltValue()
abstract class AcademicPublicationReviewPolicyDto
    implements
        Built<
          AcademicPublicationReviewPolicyDto,
          AcademicPublicationReviewPolicyDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'moderation_required')
  bool get moderationRequired;

  AcademicPublicationReviewPolicyDto._();

  factory AcademicPublicationReviewPolicyDto([
    void updates(AcademicPublicationReviewPolicyDtoBuilder b),
  ]) = _$AcademicPublicationReviewPolicyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AcademicPublicationReviewPolicyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AcademicPublicationReviewPolicyDto> get serializer =>
      _$AcademicPublicationReviewPolicyDtoSerializer();
}

class _$AcademicPublicationReviewPolicyDtoSerializer
    implements PrimitiveSerializer<AcademicPublicationReviewPolicyDto> {
  @override
  final Iterable<Type> types = const [
    AcademicPublicationReviewPolicyDto,
    _$AcademicPublicationReviewPolicyDto,
  ];

  @override
  final String wireName = r'AcademicPublicationReviewPolicyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AcademicPublicationReviewPolicyDto object, {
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
    yield r'moderation_required';
    yield serializers.serialize(
      object.moderationRequired,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AcademicPublicationReviewPolicyDto object, {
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
    required AcademicPublicationReviewPolicyDtoBuilder result,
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
        case r'moderation_required':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.moderationRequired = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AcademicPublicationReviewPolicyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AcademicPublicationReviewPolicyDtoBuilder();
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
