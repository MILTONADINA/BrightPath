//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/placement_result_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_history_response_dto.g.dart';

/// PlacementResultHistoryResponseDto
///
/// Properties:
/// * [items]
/// * [nextBeforeVersion] - Pass as before_version for the next page
@BuiltValue()
abstract class PlacementResultHistoryResponseDto
    implements
        Built<
          PlacementResultHistoryResponseDto,
          PlacementResultHistoryResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'items')
  BuiltList<PlacementResultVersionResponseDto> get items;

  /// Pass as before_version for the next page
  @BuiltValueField(wireName: r'next_before_version')
  num? get nextBeforeVersion;

  PlacementResultHistoryResponseDto._();

  factory PlacementResultHistoryResponseDto([
    void updates(PlacementResultHistoryResponseDtoBuilder b),
  ]) = _$PlacementResultHistoryResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultHistoryResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultHistoryResponseDto> get serializer =>
      _$PlacementResultHistoryResponseDtoSerializer();
}

class _$PlacementResultHistoryResponseDtoSerializer
    implements PrimitiveSerializer<PlacementResultHistoryResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultHistoryResponseDto,
    _$PlacementResultHistoryResponseDto,
  ];

  @override
  final String wireName = r'PlacementResultHistoryResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultHistoryResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'items';
    yield serializers.serialize(
      object.items,
      specifiedType: const FullType(BuiltList, [
        FullType(PlacementResultVersionResponseDto),
      ]),
    );
    yield r'next_before_version';
    yield object.nextBeforeVersion == null
        ? null
        : serializers.serialize(
            object.nextBeforeVersion,
            specifiedType: const FullType.nullable(num),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementResultHistoryResponseDto object, {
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
    required PlacementResultHistoryResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'items':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlacementResultVersionResponseDto),
                    ]),
                  )
                  as BuiltList<PlacementResultVersionResponseDto>;
          result.items.replace(valueDes);
          break;
        case r'next_before_version':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.nextBeforeVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementResultHistoryResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultHistoryResponseDtoBuilder();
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
