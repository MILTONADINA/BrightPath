//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'library_book_delete_response_dto.g.dart';

/// LibraryBookDeleteResponseDto
///
/// Properties:
/// * [count]
@BuiltValue()
abstract class LibraryBookDeleteResponseDto
    implements
        Built<
          LibraryBookDeleteResponseDto,
          LibraryBookDeleteResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  int get count;

  LibraryBookDeleteResponseDto._();

  factory LibraryBookDeleteResponseDto([
    void updates(LibraryBookDeleteResponseDtoBuilder b),
  ]) = _$LibraryBookDeleteResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(LibraryBookDeleteResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<LibraryBookDeleteResponseDto> get serializer =>
      _$LibraryBookDeleteResponseDtoSerializer();
}

class _$LibraryBookDeleteResponseDtoSerializer
    implements PrimitiveSerializer<LibraryBookDeleteResponseDto> {
  @override
  final Iterable<Type> types = const [
    LibraryBookDeleteResponseDto,
    _$LibraryBookDeleteResponseDto,
  ];

  @override
  final String wireName = r'LibraryBookDeleteResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    LibraryBookDeleteResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(int),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    LibraryBookDeleteResponseDto object, {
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
    required LibraryBookDeleteResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(int),
          ) as int;
          result.count = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  LibraryBookDeleteResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = LibraryBookDeleteResponseDtoBuilder();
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
