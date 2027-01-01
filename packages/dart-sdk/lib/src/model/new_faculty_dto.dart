//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'new_faculty_dto.g.dart';

/// NewFacultyDto
///
/// Properties:
/// * [organizationId] - Owning organization identifier
/// * [facultyName] - Faculty name
/// * [facultyCode] - Faculty code (uppercase letters and numbers only)
@BuiltValue()
abstract class NewFacultyDto
    implements Built<NewFacultyDto, NewFacultyDtoBuilder> {
  /// Owning organization identifier
  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  /// Faculty name
  @BuiltValueField(wireName: r'faculty_name')
  String get facultyName;

  /// Faculty code (uppercase letters and numbers only)
  @BuiltValueField(wireName: r'faculty_code')
  String get facultyCode;

  NewFacultyDto._();

  factory NewFacultyDto([void updates(NewFacultyDtoBuilder b)]) =
      _$NewFacultyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(NewFacultyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<NewFacultyDto> get serializer =>
      _$NewFacultyDtoSerializer();
}

class _$NewFacultyDtoSerializer implements PrimitiveSerializer<NewFacultyDto> {
  @override
  final Iterable<Type> types = const [NewFacultyDto, _$NewFacultyDto];

  @override
  final String wireName = r'NewFacultyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    NewFacultyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'faculty_name';
    yield serializers.serialize(
      object.facultyName,
      specifiedType: const FullType(String),
    );
    yield r'faculty_code';
    yield serializers.serialize(
      object.facultyCode,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    NewFacultyDto object, {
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
    required NewFacultyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.organizationId = valueDes;
          break;
        case r'faculty_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.facultyName = valueDes;
          break;
        case r'faculty_code':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.facultyCode = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  NewFacultyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = NewFacultyDtoBuilder();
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
