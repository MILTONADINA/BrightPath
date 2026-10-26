//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'material_deleted_response_dto.g.dart';

/// MaterialDeletedResponseDto
///
/// Properties:
/// * [id]
/// * [deleted]
@BuiltValue()
abstract class MaterialDeletedResponseDto
    implements
        Built<MaterialDeletedResponseDto, MaterialDeletedResponseDtoBuilder> {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'deleted')
  bool get deleted;

  MaterialDeletedResponseDto._();

  factory MaterialDeletedResponseDto([
    void updates(MaterialDeletedResponseDtoBuilder b),
  ]) = _$MaterialDeletedResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MaterialDeletedResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MaterialDeletedResponseDto> get serializer =>
      _$MaterialDeletedResponseDtoSerializer();
}

class _$MaterialDeletedResponseDtoSerializer
    implements PrimitiveSerializer<MaterialDeletedResponseDto> {
  @override
  final Iterable<Type> types = const [
    MaterialDeletedResponseDto,
    _$MaterialDeletedResponseDto,
  ];

  @override
  final String wireName = r'MaterialDeletedResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MaterialDeletedResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'deleted';
    yield serializers.serialize(
      object.deleted,
      specifiedType: const FullType(bool),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    MaterialDeletedResponseDto object, {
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
    required MaterialDeletedResponseDtoBuilder result,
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
        case r'deleted':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(bool),
          ) as bool;
          result.deleted = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MaterialDeletedResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MaterialDeletedResponseDtoBuilder();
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
