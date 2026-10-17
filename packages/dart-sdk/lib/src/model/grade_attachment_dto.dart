//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grade_attachment_dto.g.dart';

/// GradeAttachmentDto
///
/// Properties:
/// * [industrySupervisorScore] - Industry supervisor score (0-100)
/// * [institutionAssessorScore] - Institution assessor score (0-100)
@BuiltValue()
abstract class GradeAttachmentDto
    implements Built<GradeAttachmentDto, GradeAttachmentDtoBuilder> {
  /// Industry supervisor score (0-100)
  @BuiltValueField(wireName: r'industry_supervisor_score')
  num get industrySupervisorScore;

  /// Institution assessor score (0-100)
  @BuiltValueField(wireName: r'institution_assessor_score')
  num get institutionAssessorScore;

  GradeAttachmentDto._();

  factory GradeAttachmentDto([void updates(GradeAttachmentDtoBuilder b)]) =
      _$GradeAttachmentDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradeAttachmentDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradeAttachmentDto> get serializer =>
      _$GradeAttachmentDtoSerializer();
}

class _$GradeAttachmentDtoSerializer
    implements PrimitiveSerializer<GradeAttachmentDto> {
  @override
  final Iterable<Type> types = const [GradeAttachmentDto, _$GradeAttachmentDto];

  @override
  final String wireName = r'GradeAttachmentDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradeAttachmentDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'industry_supervisor_score';
    yield serializers.serialize(
      object.industrySupervisorScore,
      specifiedType: const FullType(num),
    );
    yield r'institution_assessor_score';
    yield serializers.serialize(
      object.institutionAssessorScore,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradeAttachmentDto object, {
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
    required GradeAttachmentDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'industry_supervisor_score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.industrySupervisorScore = valueDes;
          break;
        case r'institution_assessor_score':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.institutionAssessorScore = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradeAttachmentDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradeAttachmentDtoBuilder();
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
