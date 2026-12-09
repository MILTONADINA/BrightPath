//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/role_grant_list_item_dto.dart';
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/role_grant_list_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'role_grant_list_response_dto.g.dart';

/// RoleGrantListResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class RoleGrantListResponseDto
    implements
        Built<RoleGrantListResponseDto, RoleGrantListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<RoleGrantListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  RoleGrantListMetaDto get meta;

  RoleGrantListResponseDto._();

  factory RoleGrantListResponseDto([
    void updates(RoleGrantListResponseDtoBuilder b),
  ]) = _$RoleGrantListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(RoleGrantListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<RoleGrantListResponseDto> get serializer =>
      _$RoleGrantListResponseDtoSerializer();
}

class _$RoleGrantListResponseDtoSerializer
    implements PrimitiveSerializer<RoleGrantListResponseDto> {
  @override
  final Iterable<Type> types = const [
    RoleGrantListResponseDto,
    _$RoleGrantListResponseDto,
  ];

  @override
  final String wireName = r'RoleGrantListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    RoleGrantListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(RoleGrantListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(RoleGrantListMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    RoleGrantListResponseDto object, {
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
    required RoleGrantListResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'data':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(RoleGrantListItemDto),
                    ]),
                  )
                  as BuiltList<RoleGrantListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(RoleGrantListMetaDto),
                  )
                  as RoleGrantListMetaDto;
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
  RoleGrantListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = RoleGrantListResponseDtoBuilder();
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
