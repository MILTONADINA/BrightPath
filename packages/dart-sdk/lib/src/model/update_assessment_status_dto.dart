//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_assessment_status_dto.g.dart';

/// UpdateAssessmentStatusDto
///
/// Properties:
/// * [status] - New status for the assessment
@BuiltValue()
abstract class UpdateAssessmentStatusDto
    implements
        Built<UpdateAssessmentStatusDto, UpdateAssessmentStatusDtoBuilder> {
  /// New status for the assessment
  @BuiltValueField(wireName: r'status')
  UpdateAssessmentStatusDtoStatusEnum get status;
  // enum statusEnum {  draft,  published,  submitted,  verified,  released,  };

  UpdateAssessmentStatusDto._();

  factory UpdateAssessmentStatusDto([
    void updates(UpdateAssessmentStatusDtoBuilder b),
  ]) = _$UpdateAssessmentStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateAssessmentStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateAssessmentStatusDto> get serializer =>
      _$UpdateAssessmentStatusDtoSerializer();
}

class _$UpdateAssessmentStatusDtoSerializer
    implements PrimitiveSerializer<UpdateAssessmentStatusDto> {
  @override
  final Iterable<Type> types = const [
    UpdateAssessmentStatusDto,
    _$UpdateAssessmentStatusDto,
  ];

  @override
  final String wireName = r'UpdateAssessmentStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateAssessmentStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpdateAssessmentStatusDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateAssessmentStatusDto object, {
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
    required UpdateAssessmentStatusDtoBuilder result,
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
                      UpdateAssessmentStatusDtoStatusEnum,
                    ),
                  )
                  as UpdateAssessmentStatusDtoStatusEnum;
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
  UpdateAssessmentStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateAssessmentStatusDtoBuilder();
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

class UpdateAssessmentStatusDtoStatusEnum extends EnumClass {
  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'draft')
  static const UpdateAssessmentStatusDtoStatusEnum draft =
      _$updateAssessmentStatusDtoStatusEnum_draft;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'published')
  static const UpdateAssessmentStatusDtoStatusEnum published =
      _$updateAssessmentStatusDtoStatusEnum_published;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'submitted')
  static const UpdateAssessmentStatusDtoStatusEnum submitted =
      _$updateAssessmentStatusDtoStatusEnum_submitted;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'verified')
  static const UpdateAssessmentStatusDtoStatusEnum verified =
      _$updateAssessmentStatusDtoStatusEnum_verified;

  /// New status for the assessment
  @BuiltValueEnumConst(wireName: r'released')
  static const UpdateAssessmentStatusDtoStatusEnum released =
      _$updateAssessmentStatusDtoStatusEnum_released;

  static Serializer<UpdateAssessmentStatusDtoStatusEnum> get serializer =>
      _$updateAssessmentStatusDtoStatusEnumSerializer;

  const UpdateAssessmentStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateAssessmentStatusDtoStatusEnum> get values =>
      _$updateAssessmentStatusDtoStatusEnumValues;
  static UpdateAssessmentStatusDtoStatusEnum valueOf(String name) =>
      _$updateAssessmentStatusDtoStatusEnumValueOf(name);
}
