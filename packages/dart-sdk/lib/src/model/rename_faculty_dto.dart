//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'rename_faculty_dto.g.dart';

/// RenameFacultyDto
///
/// Properties:
/// * [facultyName] - Faculty name
@BuiltValue()
abstract class RenameFacultyDto
    implements Built<RenameFacultyDto, RenameFacultyDtoBuilder> {
  /// Faculty name
  @BuiltValueField(wireName: r'faculty_name')
  String get facultyName;

  RenameFacultyDto._();

  factory RenameFacultyDto([void updates(RenameFacultyDtoBuilder b)]) =
      _$RenameFacultyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RenameFacultyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RenameFacultyDto> get serializer =>
      _$RenameFacultyDtoSerializer();
}

class _$RenameFacultyDtoSerializer
    implements PrimitiveSerializer<RenameFacultyDto> {
  @override
  final Iterable<Type> types = const [RenameFacultyDto, _$RenameFacultyDto];

  @override
  final String wireName = r'RenameFacultyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RenameFacultyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'faculty_name';
    yield serializers.serialize(
      object.facultyName,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RenameFacultyDto object, {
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
    required RenameFacultyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'faculty_name':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.facultyName = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  RenameFacultyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RenameFacultyDtoBuilder();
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
