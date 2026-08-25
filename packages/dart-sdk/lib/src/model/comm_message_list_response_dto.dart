//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/comm_message_list_item_dto.dart';
import 'package:brightpath_api/src/model/comm_message_page_meta_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'comm_message_list_response_dto.g.dart';

/// CommMessageListResponseDto
///
/// Properties:
/// * [data]
/// * [meta]
@BuiltValue()
abstract class CommMessageListResponseDto
    implements
        Built<CommMessageListResponseDto, CommMessageListResponseDtoBuilder> {
  @BuiltValueField(wireName: r'data')
  BuiltList<CommMessageListItemDto> get data;

  @BuiltValueField(wireName: r'meta')
  CommMessagePageMetaDto get meta;

  CommMessageListResponseDto._();

  factory CommMessageListResponseDto([
    void updates(CommMessageListResponseDtoBuilder b),
  ]) = _$CommMessageListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CommMessageListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CommMessageListResponseDto> get serializer =>
      _$CommMessageListResponseDtoSerializer();
}

class _$CommMessageListResponseDtoSerializer
    implements PrimitiveSerializer<CommMessageListResponseDto> {
  @override
  final Iterable<Type> types = const [
    CommMessageListResponseDto,
    _$CommMessageListResponseDto,
  ];

  @override
  final String wireName = r'CommMessageListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CommMessageListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(CommMessageListItemDto),
      ]),
    );
    yield r'meta';
    yield serializers.serialize(
      object.meta,
      specifiedType: const FullType(CommMessagePageMetaDto),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    CommMessageListResponseDto object, {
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
    required CommMessageListResponseDtoBuilder result,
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
                      FullType(CommMessageListItemDto),
                    ]),
                  )
                  as BuiltList<CommMessageListItemDto>;
          result.data.replace(valueDes);
          break;
        case r'meta':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(CommMessagePageMetaDto),
                  )
                  as CommMessagePageMetaDto;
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
  CommMessageListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CommMessageListResponseDtoBuilder();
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
