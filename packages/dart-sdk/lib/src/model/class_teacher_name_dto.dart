//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'class_teacher_name_dto.g.dart';

/// ClassTeacherNameDto
///
/// Properties:
/// * [staffId]
/// * [displayName]
@BuiltValue()
abstract class ClassTeacherNameDto
    implements Built<ClassTeacherNameDto, ClassTeacherNameDtoBuilder> {
  @BuiltValueField(wireName: r'staff_id')
  String get staffId;

  @BuiltValueField(wireName: r'display_name')
  String? get displayName;

  ClassTeacherNameDto._();

  factory ClassTeacherNameDto([void updates(ClassTeacherNameDtoBuilder b)]) =
      _$ClassTeacherNameDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ClassTeacherNameDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ClassTeacherNameDto> get serializer =>
      _$ClassTeacherNameDtoSerializer();
}

class _$ClassTeacherNameDtoSerializer
    implements PrimitiveSerializer<ClassTeacherNameDto> {
  @override
  final Iterable<Type> types = const [
    ClassTeacherNameDto,
    _$ClassTeacherNameDto
  ];

  @override
  final String wireName = r'ClassTeacherNameDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ClassTeacherNameDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'staff_id';
    yield serializers.serialize(
      object.staffId,
      specifiedType: const FullType(String),
    );
    yield r'display_name';
    yield object.displayName == null
        ? null
        : serializers.serialize(
            object.displayName,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    ClassTeacherNameDto object, {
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
    required ClassTeacherNameDtoBuilder result,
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
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.displayName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ClassTeacherNameDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ClassTeacherNameDtoBuilder();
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
