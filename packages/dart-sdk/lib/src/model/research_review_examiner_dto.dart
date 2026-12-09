//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'research_review_examiner_dto.g.dart';

/// ResearchReviewExaminerDto
///
/// Properties:
/// * [examinerRef] - Stable minimised examiner reference
/// * [purpose]
@BuiltValue()
abstract class ResearchReviewExaminerDto
    implements
        Built<ResearchReviewExaminerDto, ResearchReviewExaminerDtoBuilder> {
  /// Stable minimised examiner reference
  @BuiltValueField(wireName: r'examinerRef')
  String get examinerRef;

  @BuiltValueField(wireName: r'purpose')
  ResearchReviewExaminerDtoPurposeEnum get purpose;
  // enum purposeEnum {  examination,  };

  ResearchReviewExaminerDto._();

  factory ResearchReviewExaminerDto([
    void updates(ResearchReviewExaminerDtoBuilder b),
  ]) = _$ResearchReviewExaminerDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ResearchReviewExaminerDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ResearchReviewExaminerDto> get serializer =>
      _$ResearchReviewExaminerDtoSerializer();
}

class _$ResearchReviewExaminerDtoSerializer
    implements PrimitiveSerializer<ResearchReviewExaminerDto> {
  @override
  final Iterable<Type> types = const [
    ResearchReviewExaminerDto,
    _$ResearchReviewExaminerDto,
  ];

  @override
  final String wireName = r'ResearchReviewExaminerDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ResearchReviewExaminerDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'examinerRef';
    yield serializers.serialize(
      object.examinerRef,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(ResearchReviewExaminerDtoPurposeEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ResearchReviewExaminerDto object, {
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
    required ResearchReviewExaminerDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'examinerRef':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.examinerRef = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      ResearchReviewExaminerDtoPurposeEnum,
                    ),
                  )
                  as ResearchReviewExaminerDtoPurposeEnum;
          result.purpose = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ResearchReviewExaminerDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ResearchReviewExaminerDtoBuilder();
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

class ResearchReviewExaminerDtoPurposeEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'examination')
  static const ResearchReviewExaminerDtoPurposeEnum examination =
      _$researchReviewExaminerDtoPurposeEnum_examination;

  static Serializer<ResearchReviewExaminerDtoPurposeEnum> get serializer =>
      _$researchReviewExaminerDtoPurposeEnumSerializer;

  const ResearchReviewExaminerDtoPurposeEnum._(String name) : super(name);

  static BuiltSet<ResearchReviewExaminerDtoPurposeEnum> get values =>
      _$researchReviewExaminerDtoPurposeEnumValues;
  static ResearchReviewExaminerDtoPurposeEnum valueOf(String name) =>
      _$researchReviewExaminerDtoPurposeEnumValueOf(name);
}
