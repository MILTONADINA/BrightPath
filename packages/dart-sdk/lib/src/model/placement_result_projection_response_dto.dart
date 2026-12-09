//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/placement_result_version_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_projection_response_dto.g.dart';

/// PlacementResultProjectionResponseDto
///
/// Properties:
/// * [state]
/// * [result]
@BuiltValue()
abstract class PlacementResultProjectionResponseDto
    implements
        Built<
          PlacementResultProjectionResponseDto,
          PlacementResultProjectionResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'state')
  PlacementResultProjectionResponseDtoStateEnum get state;
  // enum stateEnum {  none,  outcome_unpublished,  appeal_pending,  published,  };

  @BuiltValueField(wireName: r'result')
  PlacementResultVersionResponseDto? get result;

  PlacementResultProjectionResponseDto._();

  factory PlacementResultProjectionResponseDto([
    void updates(PlacementResultProjectionResponseDtoBuilder b),
  ]) = _$PlacementResultProjectionResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultProjectionResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultProjectionResponseDto> get serializer =>
      _$PlacementResultProjectionResponseDtoSerializer();
}

class _$PlacementResultProjectionResponseDtoSerializer
    implements PrimitiveSerializer<PlacementResultProjectionResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultProjectionResponseDto,
    _$PlacementResultProjectionResponseDto,
  ];

  @override
  final String wireName = r'PlacementResultProjectionResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultProjectionResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(
        PlacementResultProjectionResponseDtoStateEnum,
      ),
    );
    yield r'result';
    yield object.result == null
        ? null
        : serializers.serialize(
            object.result,
            specifiedType: const FullType.nullable(
              PlacementResultVersionResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementResultProjectionResponseDto object, {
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
    required PlacementResultProjectionResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      PlacementResultProjectionResponseDtoStateEnum,
                    ),
                  )
                  as PlacementResultProjectionResponseDtoStateEnum;
          result.state = valueDes;
          break;
        case r'result':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PlacementResultVersionResponseDto,
                    ),
                  )
                  as PlacementResultVersionResponseDto?;
          if (valueDes == null) continue;
          result.result.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementResultProjectionResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultProjectionResponseDtoBuilder();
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

class PlacementResultProjectionResponseDtoStateEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'none')
  static const PlacementResultProjectionResponseDtoStateEnum none =
      _$placementResultProjectionResponseDtoStateEnum_none;
  @BuiltValueEnumConst(wireName: r'outcome_unpublished')
  static const PlacementResultProjectionResponseDtoStateEnum
  outcomeUnpublished =
      _$placementResultProjectionResponseDtoStateEnum_outcomeUnpublished;
  @BuiltValueEnumConst(wireName: r'appeal_pending')
  static const PlacementResultProjectionResponseDtoStateEnum appealPending =
      _$placementResultProjectionResponseDtoStateEnum_appealPending;
  @BuiltValueEnumConst(wireName: r'published')
  static const PlacementResultProjectionResponseDtoStateEnum published =
      _$placementResultProjectionResponseDtoStateEnum_published;

  static Serializer<PlacementResultProjectionResponseDtoStateEnum>
  get serializer => _$placementResultProjectionResponseDtoStateEnumSerializer;

  const PlacementResultProjectionResponseDtoStateEnum._(String name)
    : super(name);

  static BuiltSet<PlacementResultProjectionResponseDtoStateEnum> get values =>
      _$placementResultProjectionResponseDtoStateEnumValues;
  static PlacementResultProjectionResponseDtoStateEnum valueOf(String name) =>
      _$placementResultProjectionResponseDtoStateEnumValueOf(name);
}
