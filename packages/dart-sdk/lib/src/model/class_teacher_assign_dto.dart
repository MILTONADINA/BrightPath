//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_teacher_assign_dto.g.dart';

/// ClassTeacherAssignDto
///
/// Properties:
/// * [staffId] - A staff id from GET /academic/staff-choices
/// * [intentId] - One per reviewed action; a retry reuses it
@BuiltValue()
abstract class ClassTeacherAssignDto
    implements Built<ClassTeacherAssignDto, ClassTeacherAssignDtoBuilder> {
  /// A staff id from GET /academic/staff-choices
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  /// One per reviewed action; a retry reuses it
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  ClassTeacherAssignDto._();

  factory ClassTeacherAssignDto(
      [void updates(ClassTeacherAssignDtoBuilder b)]) = _$ClassTeacherAssignDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassTeacherAssignDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassTeacherAssignDto> get serializer =>
      _$ClassTeacherAssignDtoSerializer();
}

class _$ClassTeacherAssignDtoSerializer
    implements PrimitiveSerializer<ClassTeacherAssignDto> {
  @override
  final Iterable<Type> types = const [
    ClassTeacherAssignDto,
    _$ClassTeacherAssignDto
  ];

  @override
  final String wireName = r'ClassTeacherAssignDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassTeacherAssignDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassTeacherAssignDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ClassTeacherAssignDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.staffId = valueDes;
          break;
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  ClassTeacherAssignDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassTeacherAssignDtoBuilder();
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
