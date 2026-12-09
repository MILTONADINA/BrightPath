//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_appeal_response_dto.g.dart';

/// PlacementResultAppealResponseDto
///
/// Properties:
/// * [id]
/// * [placementId]
/// * [resultVersionId]
/// * [grounds]
/// * [openedBy]
/// * [intentId]
/// * [createdAt]
@BuiltValue()
abstract class PlacementResultAppealResponseDto
    implements
        Built<
          PlacementResultAppealResponseDto,
          PlacementResultAppealResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'placement_id')
  String get placementId;

  @BuiltValueField(wireName: r'result_version_id')
  String get resultVersionId;

  @BuiltValueField(wireName: r'grounds')
  String get grounds;

  @BuiltValueField(wireName: r'opened_by')
  String get openedBy;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'created_at')
  DateTime get createdAt;

  PlacementResultAppealResponseDto._();

  factory PlacementResultAppealResponseDto([
    void updates(PlacementResultAppealResponseDtoBuilder b),
  ]) = _$PlacementResultAppealResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultAppealResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultAppealResponseDto> get serializer =>
      _$PlacementResultAppealResponseDtoSerializer();
}

class _$PlacementResultAppealResponseDtoSerializer
    implements PrimitiveSerializer<PlacementResultAppealResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultAppealResponseDto,
    _$PlacementResultAppealResponseDto,
  ];

  @override
  final String wireName = r'PlacementResultAppealResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultAppealResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'placement_id';
    yield serializers.serialize(
      object.placementId,
      specifiedType: const FullType(String),
    );
    yield r'result_version_id';
    yield serializers.serialize(
      object.resultVersionId,
      specifiedType: const FullType(String),
    );
    yield r'grounds';
    yield serializers.serialize(
      object.grounds,
      specifiedType: const FullType(String),
    );
    yield r'opened_by';
    yield serializers.serialize(
      object.openedBy,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'created_at';
    yield serializers.serialize(
      object.createdAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementResultAppealResponseDto object, {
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
    required PlacementResultAppealResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
          break;
        case r'placement_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.placementId = valueDes;
          break;
        case r'result_version_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.resultVersionId = valueDes;
          break;
        case r'grounds':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grounds = valueDes;
          break;
        case r'opened_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.openedBy = valueDes;
          break;
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        case r'created_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.createdAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementResultAppealResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultAppealResponseDtoBuilder();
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
