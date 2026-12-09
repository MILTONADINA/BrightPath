//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/tvet_placement_outcome_item_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tvet_placement_outcome_list_response_dto.g.dart';

/// TvetPlacementOutcomeListResponseDto
///
/// Properties:
/// * [data]
/// * [nextCursor]
@BuiltValue()
abstract class TvetPlacementOutcomeListResponseDto
    implements
        Built<
          TvetPlacementOutcomeListResponseDto,
          TvetPlacementOutcomeListResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'data')
  BuiltList<TvetPlacementOutcomeItemDto> get data;

  @BuiltValueField(wireName: r'next_cursor')
  String? get nextCursor;

  TvetPlacementOutcomeListResponseDto._();

  factory TvetPlacementOutcomeListResponseDto([
    void updates(TvetPlacementOutcomeListResponseDtoBuilder b),
  ]) = _$TvetPlacementOutcomeListResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TvetPlacementOutcomeListResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TvetPlacementOutcomeListResponseDto> get serializer =>
      _$TvetPlacementOutcomeListResponseDtoSerializer();
}

class _$TvetPlacementOutcomeListResponseDtoSerializer
    implements PrimitiveSerializer<TvetPlacementOutcomeListResponseDto> {
  @override
  final Iterable<Type> types = const [
    TvetPlacementOutcomeListResponseDto,
    _$TvetPlacementOutcomeListResponseDto,
  ];

  @override
  final String wireName = r'TvetPlacementOutcomeListResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TvetPlacementOutcomeListResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'data';
    yield serializers.serialize(
      object.data,
      specifiedType: const FullType(BuiltList, [
        FullType(TvetPlacementOutcomeItemDto),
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
    TvetPlacementOutcomeListResponseDto object, {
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
    required TvetPlacementOutcomeListResponseDtoBuilder result,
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
                      FullType(TvetPlacementOutcomeItemDto),
                    ]),
                  )
                  as BuiltList<TvetPlacementOutcomeItemDto>;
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
  TvetPlacementOutcomeListResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TvetPlacementOutcomeListResponseDtoBuilder();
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
