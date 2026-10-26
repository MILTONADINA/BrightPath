//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'material_file_removed_response_dto.g.dart';

/// MaterialFileRemovedResponseDto
///
/// Properties:
/// * [id]
/// * [fileUrl]
@BuiltValue()
abstract class MaterialFileRemovedResponseDto
    implements
        Built<
          MaterialFileRemovedResponseDto,
          MaterialFileRemovedResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'file_url')
  String? get fileUrl;

  MaterialFileRemovedResponseDto._();

  factory MaterialFileRemovedResponseDto([
    void updates(MaterialFileRemovedResponseDtoBuilder b),
  ]) = _$MaterialFileRemovedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaterialFileRemovedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaterialFileRemovedResponseDto> get serializer =>
      _$MaterialFileRemovedResponseDtoSerializer();
}

class _$MaterialFileRemovedResponseDtoSerializer
    implements PrimitiveSerializer<MaterialFileRemovedResponseDto> {
  @override
  final Iterable<Type> types = const [
    MaterialFileRemovedResponseDto,
    _$MaterialFileRemovedResponseDto,
  ];

  @override
  final String wireName = r'MaterialFileRemovedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaterialFileRemovedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'file_url';
    yield object.fileUrl == null
        ? null
        : serializers.serialize(
            object.fileUrl,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaterialFileRemovedResponseDto object, {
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
    required MaterialFileRemovedResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.id = valueDes;
          break;
        case r'file_url':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.fileUrl = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaterialFileRemovedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaterialFileRemovedResponseDtoBuilder();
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
