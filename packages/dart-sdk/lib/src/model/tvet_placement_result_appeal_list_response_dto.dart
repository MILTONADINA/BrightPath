//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_result_appeal_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_result_appeal_list_response_dto.g.dart';

/// TvetPlacementResultAppealListResponseDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class TvetPlacementResultAppealListResponseDto
    implements
        Built<
          TvetPlacementResultAppealListResponseDto,
          TvetPlacementResultAppealListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TvetPlacementResultAppealItemDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TvetPlacementResultAppealListResponseDto._();

  factory TvetPlacementResultAppealListResponseDto([
    void updates(TvetPlacementResultAppealListResponseDtoBuilder b),
  ]) = _$TvetPlacementResultAppealListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementResultAppealListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementResultAppealListResponseDto> get serializer =>
      _$TvetPlacementResultAppealListResponseDtoSerializer();
}

class _$TvetPlacementResultAppealListResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementResultAppealListResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementResultAppealListResponseDto,
    _$TvetPlacementResultAppealListResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementResultAppealListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementResultAppealListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementResultAppealItemDto),
      ]),
    );
    yield r'next_cursor';
    yield object.nextCursor == null
        ? null
        : serializers.serialize(
            object.nextCursor,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    TvetPlacementResultAppealListResponseDto object, {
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
    required TvetPlacementResultAppealListResponseDtoBuilder result,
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
                      FullType(TvetPlacementResultAppealItemDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementResultAppealItemDto>;
          result.data.replace(valueDes);
          break;
        case r'next_cursor':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.nextCursor = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  TvetPlacementResultAppealListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementResultAppealListResponseDtoBuilder();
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
