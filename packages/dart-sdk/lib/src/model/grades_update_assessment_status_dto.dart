//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'grades_update_assessment_status_dto.g.dart';

/// GradesUpdateAssessmentStatusDto
///
/// Properties:
/// * [status] - New status for the assessment
@BuiltValue()
abstract class GradesUpdateAssessmentStatusDto
    implements
        Built<
          GradesUpdateAssessmentStatusDto,
          GradesUpdateAssessmentStatusDtoBuilder
        > {
  /// New status for the assessment
  @BuiltValueField(wireName: r'status')
  GradesUpdateAssessmentStatusDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  submitted,  verified,  released,  };

  GradesUpdateAssessmentStatusDto._();

  factory GradesUpdateAssessmentStatusDto([
    void updates(GradesUpdateAssessmentStatusDtoBuilder b),
  ]) = _$GradesUpdateAssessmentStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GradesUpdateAssessmentStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GradesUpdateAssessmentStatusDto> get serializer =>
      _$GradesUpdateAssessmentStatusDtoSerializer();
}

class _$GradesUpdateAssessmentStatusDtoSerializer
    implements PrimitiveSerializer<GradesUpdateAssessmentStatusDto> {
  @override
  final Iterable<Type> types = const [
    GradesUpdateAssessmentStatusDto,
    _$GradesUpdateAssessmentStatusDto,
  ];

  @override
  final String wireName = r'GradesUpdateAssessmentStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GradesUpdateAssessmentStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(GradesUpdateAssessmentStatusDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GradesUpdateAssessmentStatusDto object, {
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
    required GradesUpdateAssessmentStatusDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      GradesUpdateAssessmentStatusDtoStatusEnum,
                    ),
                  )
                  as GradesUpdateAssessmentStatusDtoStatusEnum;
          result.status = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  GradesUpdateAssessmentStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GradesUpdateAssessmentStatusDtoBuilder();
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

class GradesUpdateAssessmentStatusDtoStatusEnum extends EnumClass {
  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'draft')
  static const GradesUpdateAssessmentStatusDtoStatusEnum draft =
      _$gradesUpdateAssessmentStatusDtoStatusEnum_draft;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'published')
  static const GradesUpdateAssessmentStatusDtoStatusEnum published =
      _$gradesUpdateAssessmentStatusDtoStatusEnum_published;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'submitted')
  static const GradesUpdateAssessmentStatusDtoStatusEnum submitted =
      _$gradesUpdateAssessmentStatusDtoStatusEnum_submitted;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'verified')
  static const GradesUpdateAssessmentStatusDtoStatusEnum verified =
      _$gradesUpdateAssessmentStatusDtoStatusEnum_verified;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'released')
  static const GradesUpdateAssessmentStatusDtoStatusEnum released =
      _$gradesUpdateAssessmentStatusDtoStatusEnum_released;

  static Serializer<GradesUpdateAssessmentStatusDtoStatusEnum> get serializer =>
      _$gradesUpdateAssessmentStatusDtoStatusEnumSerializer;

  const GradesUpdateAssessmentStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<GradesUpdateAssessmentStatusDtoStatusEnum> get values =>
      _$gradesUpdateAssessmentStatusDtoStatusEnumValues;
  static GradesUpdateAssessmentStatusDtoStatusEnum valueOf(String name) =>
      _$gradesUpdateAssessmentStatusDtoStatusEnumValueOf(name);
}
