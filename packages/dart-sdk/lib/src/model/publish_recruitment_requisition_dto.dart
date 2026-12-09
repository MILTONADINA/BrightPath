//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'publish_recruitment_requisition_dto.g.dart';

/// PublishRecruitmentRequisitionDto
///
/// Properties:
/// * [intentId]
/// * [reviewedRevision] - The draft revision the publisher reviewed (stale review is refused).
@BuiltValue()
abstract class PublishRecruitmentRequisitionDto
    implements
        Built<
          PublishRecruitmentRequisitionDto,
          PublishRecruitmentRequisitionDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The draft revision the publisher reviewed (stale review is refused).
  @BuiltValueField(wireName: r'reviewed_revision')
  num get reviewedRevision;

  PublishRecruitmentRequisitionDto._();

  factory PublishRecruitmentRequisitionDto([
    void updates(PublishRecruitmentRequisitionDtoBuilder b),
  ]) = _$PublishRecruitmentRequisitionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PublishRecruitmentRequisitionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PublishRecruitmentRequisitionDto> get serializer =>
      _$PublishRecruitmentRequisitionDtoSerializer();
}

class _$PublishRecruitmentRequisitionDtoSerializer
    implements PrimitiveSerializer<PublishRecruitmentRequisitionDto> {
  @override
  final Iterable<Type> types = const [
    PublishRecruitmentRequisitionDto,
    _$PublishRecruitmentRequisitionDto,
  ];

  @override
  final String wireName = r'PublishRecruitmentRequisitionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PublishRecruitmentRequisitionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reviewed_revision';
    yield serializers.serialize(
      object.reviewedRevision,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PublishRecruitmentRequisitionDto object, {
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
    required PublishRecruitmentRequisitionDtoBuilder result,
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
        case r'reviewed_revision':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.reviewedRevision = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PublishRecruitmentRequisitionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PublishRecruitmentRequisitionDtoBuilder();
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
