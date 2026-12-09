//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assign_student_to_house_dto.g.dart';

/// AssignStudentToHouseDto
///
/// Properties:
/// * [studentId] - Student ID
/// * [houseId] - House ID
/// * [academicYearId] - Academic year ID
@BuiltValue()
abstract class AssignStudentToHouseDto
    implements Built<AssignStudentToHouseDto, AssignStudentToHouseDtoBuilder> {
  /// Student ID
  @BuiltValueField(wireName: r'studentId')
  String get studentId;

  /// House ID
  @BuiltValueField(wireName: r'houseId')
  String get houseId;

  /// Academic year ID
  @BuiltValueField(wireName: r'academicYearId')
  String get academicYearId;

  AssignStudentToHouseDto._();

  factory AssignStudentToHouseDto([
    void updates(AssignStudentToHouseDtoBuilder b),
  ]) = _$AssignStudentToHouseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignStudentToHouseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignStudentToHouseDto> get serializer =>
      _$AssignStudentToHouseDtoSerializer();
}

class _$AssignStudentToHouseDtoSerializer
    implements PrimitiveSerializer<AssignStudentToHouseDto> {
  @override
  final Iterable<Type> types = const [
    AssignStudentToHouseDto,
    _$AssignStudentToHouseDto,
  ];

  @override
  final String wireName = r'AssignStudentToHouseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignStudentToHouseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'studentId';
    yield serializers.serialize(
      object.studentId,
      specifiedType: const FullType(String),
    );
    yield r'houseId';
    yield serializers.serialize(
      object.houseId,
      specifiedType: const FullType(String),
    );
    yield r'academicYearId';
    yield serializers.serialize(
      object.academicYearId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignStudentToHouseDto object, {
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
    required AssignStudentToHouseDtoBuilder result,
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
        case r'houseId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.houseId = valueDes;
          break;
        case r'academicYearId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.academicYearId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  AssignStudentToHouseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignStudentToHouseDtoBuilder();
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
