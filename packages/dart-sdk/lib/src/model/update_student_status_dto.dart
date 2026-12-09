//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'update_student_status_dto.g.dart';

/// UpdateStudentStatusDto
///
/// Properties:
/// * [status] - New status for the student (e.g. active, inactive, graduated)
@BuiltValue()
abstract class UpdateStudentStatusDto
    implements Built<UpdateStudentStatusDto, UpdateStudentStatusDtoBuilder> {
  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueField(wireName: r'status')
  UpdateStudentStatusDtoStatusEnum get status;
  // enum statusEnum {  active,  inactive,  enrolled,  graduated,  transferred,  withdrawn,  suspended,  };

  UpdateStudentStatusDto._();

  factory UpdateStudentStatusDto([
    void updates(UpdateStudentStatusDtoBuilder b),
  ]) = _$UpdateStudentStatusDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UpdateStudentStatusDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UpdateStudentStatusDto> get serializer =>
      _$UpdateStudentStatusDtoSerializer();
}

class _$UpdateStudentStatusDtoSerializer
    implements PrimitiveSerializer<UpdateStudentStatusDto> {
  @override
  final Iterable<Type> types = const [
    UpdateStudentStatusDto,
    _$UpdateStudentStatusDto,
  ];

  @override
  final String wireName = r'UpdateStudentStatusDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UpdateStudentStatusDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(UpdateStudentStatusDtoStatusEnum),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    UpdateStudentStatusDto object, {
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
    required UpdateStudentStatusDtoBuilder result,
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
                      UpdateStudentStatusDtoStatusEnum,
                    ),
                  )
                  as UpdateStudentStatusDtoStatusEnum;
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
  UpdateStudentStatusDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UpdateStudentStatusDtoBuilder();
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

class UpdateStudentStatusDtoStatusEnum extends EnumClass {
  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'active')
  static const UpdateStudentStatusDtoStatusEnum active =
      _$updateStudentStatusDtoStatusEnum_active;

  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'inactive')
  static const UpdateStudentStatusDtoStatusEnum inactive =
      _$updateStudentStatusDtoStatusEnum_inactive;

  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'enrolled')
  static const UpdateStudentStatusDtoStatusEnum enrolled =
      _$updateStudentStatusDtoStatusEnum_enrolled;

  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'graduated')
  static const UpdateStudentStatusDtoStatusEnum graduated =
      _$updateStudentStatusDtoStatusEnum_graduated;

  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'transferred')
  static const UpdateStudentStatusDtoStatusEnum transferred =
      _$updateStudentStatusDtoStatusEnum_transferred;

  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'withdrawn')
  static const UpdateStudentStatusDtoStatusEnum withdrawn =
      _$updateStudentStatusDtoStatusEnum_withdrawn;

  /// New status for the student (e.g. active, inactive, graduated)
  @BuiltValueEnumConst(wireName: r'suspended')
  static const UpdateStudentStatusDtoStatusEnum suspended =
      _$updateStudentStatusDtoStatusEnum_suspended;

  static Serializer<UpdateStudentStatusDtoStatusEnum> get serializer =>
      _$updateStudentStatusDtoStatusEnumSerializer;

  const UpdateStudentStatusDtoStatusEnum._(String name) : super(name);

  static BuiltSet<UpdateStudentStatusDtoStatusEnum> get values =>
      _$updateStudentStatusDtoStatusEnumValues;
  static UpdateStudentStatusDtoStatusEnum valueOf(String name) =>
      _$updateStudentStatusDtoStatusEnumValueOf(name);
}
