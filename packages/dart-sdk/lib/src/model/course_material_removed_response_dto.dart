//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'course_material_removed_response_dto.g.dart';

/// CourseMaterialRemovedResponseDto
///
/// Properties:
/// * [success]
@BuiltValue()
abstract class CourseMaterialRemovedResponseDto
    implements
        Built<
          CourseMaterialRemovedResponseDto,
          CourseMaterialRemovedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'success')
  bool get success;

  CourseMaterialRemovedResponseDto._();

  factory CourseMaterialRemovedResponseDto([
    void updates(CourseMaterialRemovedResponseDtoBuilder b),
  ]) = _$CourseMaterialRemovedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CourseMaterialRemovedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CourseMaterialRemovedResponseDto> get serializer =>
      _$CourseMaterialRemovedResponseDtoSerializer();
}

class _$CourseMaterialRemovedResponseDtoSerializer
    implements PrimitiveSerializer<CourseMaterialRemovedResponseDto> {
  @override
  final Iterable<Type> types = const [
    CourseMaterialRemovedResponseDto,
    _$CourseMaterialRemovedResponseDto,
  ];

  @override
  final String wireName = r'CourseMaterialRemovedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CourseMaterialRemovedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'success';
    yield serializers.serialize(
      object.success,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CourseMaterialRemovedResponseDto object, {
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
    required CourseMaterialRemovedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'success':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.success = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CourseMaterialRemovedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CourseMaterialRemovedResponseDtoBuilder();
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
