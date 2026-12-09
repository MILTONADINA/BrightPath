//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'staff_import_assign_class_teacher_dto.g.dart';

/// StaffImportAssignClassTeacherDto
///
/// Properties:
/// * [classSectionId] - Exact class section id
/// * [teacherId] - Teacher (profile/user) id
@BuiltValue()
abstract class StaffImportAssignClassTeacherDto
    implements
        Built<
          StaffImportAssignClassTeacherDto,
          StaffImportAssignClassTeacherDtoBuilder
        > {
  /// Exact class section id
  @BuiltValueField(wireName: r'classSectionId')
  String get classSectionId;

  /// Teacher (profile/user) id
  @BuiltValueField(wireName: r'teacherId')
  String get teacherId;

  StaffImportAssignClassTeacherDto._();

  factory StaffImportAssignClassTeacherDto([
    void updates(StaffImportAssignClassTeacherDtoBuilder b),
  ]) = _$StaffImportAssignClassTeacherDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(StaffImportAssignClassTeacherDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<StaffImportAssignClassTeacherDto> get serializer =>
      _$StaffImportAssignClassTeacherDtoSerializer();
}

class _$StaffImportAssignClassTeacherDtoSerializer
    implements PrimitiveSerializer<StaffImportAssignClassTeacherDto> {
  @override
  final Iterable<Type> types = const [
    StaffImportAssignClassTeacherDto,
    _$StaffImportAssignClassTeacherDto,
  ];

  @override
  final String wireName = r'StaffImportAssignClassTeacherDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    StaffImportAssignClassTeacherDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'classSectionId';
    yield serializers.serialize(
      object.classSectionId,
      specifiedType: const FullType(String),
    );
    yield r'teacherId';
    yield serializers.serialize(
      object.teacherId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    StaffImportAssignClassTeacherDto object, {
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
    required StaffImportAssignClassTeacherDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'classSectionId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.classSectionId = valueDes;
          break;
        case r'teacherId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.teacherId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  StaffImportAssignClassTeacherDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = StaffImportAssignClassTeacherDtoBuilder();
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
