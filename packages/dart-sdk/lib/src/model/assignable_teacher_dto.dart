//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'assignable_teacher_dto.g.dart';

/// AssignableTeacherDto
///
/// Properties:
/// * [userId] - What POST /timetables/assign-teacher takes as userId
/// * [staffId] - Staff record at the school; null for a grant-only holder
/// * [displayName]
@BuiltValue()
abstract class AssignableTeacherDto
    implements Built<AssignableTeacherDto, AssignableTeacherDtoBuilder> {
  /// What POST /timetables/assign-teacher takes as userId
  @BuiltValueField(wireName: r'user_id')
  String get userId;

  /// Staff record at the school; null for a grant-only holder
  @BuiltValueField(wireName: r'staff_id')
  String? get staffId;

  @BuiltValueField(wireName: r'display_name')
  String get displayName;

  AssignableTeacherDto._();

  factory AssignableTeacherDto([void updates(AssignableTeacherDtoBuilder b)]) =
      _$AssignableTeacherDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(AssignableTeacherDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<AssignableTeacherDto> get serializer =>
      _$AssignableTeacherDtoSerializer();
}

class _$AssignableTeacherDtoSerializer
    implements PrimitiveSerializer<AssignableTeacherDto> {
  @override
  final Iterable<Type> types = const [
    AssignableTeacherDto,
    _$AssignableTeacherDto
  ];

  @override
  final String wireName = r'AssignableTeacherDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    AssignableTeacherDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'user_id';
    yield serializers.serialize(
      object.userId,
      specifiedType: const FullType(String),
    );
    yield r'staff_id';
    yield object.staffId == null
        ? null
        : serializers.serialize(
            object.staffId,
            specifiedType: const FullType.nullable(String),
          );
    yield r'display_name';
    yield serializers.serialize(
      object.displayName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    AssignableTeacherDto object, {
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
    required AssignableTeacherDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'user_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.userId = valueDes;
          break;
        case r'staff_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.staffId = valueDes;
          break;
        case r'display_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  AssignableTeacherDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = AssignableTeacherDtoBuilder();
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
