//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/id_keyset_page_meta_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:built_value/json_object.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'id_keyset_page_response_dto.g.dart';

/// IdKeysetPageResponseDto
///
/// Properties:
/// * [data] - Rows ordered by id ascending
/// * [meta]
@BuiltValue()
abstract class IdKeysetPageResponseDto
    implements Built<IdKeysetPageResponseDto, IdKeysetPageResponseDtoBuilder> {
  /// Rows ordered by id ascending
  @BuiltValueField(wireName: r'data')
  BuiltList<JsonObject> get data;

  @BuiltValueField(wireName: r'meta')
  IdKeysetPageMetaDto get meta;

  IdKeysetPageResponseDto._();

  factory IdKeysetPageResponseDto([
    void updates(IdKeysetPageResponseDtoBuilder b),
  ]) = _$IdKeysetPageResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(IdKeysetPageResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<IdKeysetPageResponseDto> get serializer =>
      _$IdKeysetPageResponseDtoSerializer();
}

class _$IdKeysetPageResponseDtoSerializer
    implements PrimitiveSerializer<IdKeysetPageResponseDto> {
  @override
  final Iterable<Type> types = const [
    IdKeysetPageResponseDto,
    _$IdKeysetPageResponseDto,
  ];

  @override
  final String wireName = r'IdKeysetPageResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    IdKeysetPageResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(IdKeysetPageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    IdKeysetPageResponseDto object, {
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
    required IdKeysetPageResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [FullType(JsonObject)]),
          ) as BuiltList<JsonObject>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(IdKeysetPageMetaDto),
          ) as IdKeysetPageMetaDto;
          result.meta.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  IdKeysetPageResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = IdKeysetPageResponseDtoBuilder();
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
