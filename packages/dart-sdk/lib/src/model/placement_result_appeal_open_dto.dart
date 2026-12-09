//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_result_appeal_open_dto.g.dart';

/// PlacementResultAppealOpenDto
///
/// Properties:
/// * [intentId]
/// * [resultVersionId] - The published result version appealed; it must be the latest version
/// * [grounds]
@BuiltValue()
abstract class PlacementResultAppealOpenDto
    implements
        Built<
          PlacementResultAppealOpenDto,
          PlacementResultAppealOpenDtoBuilder
        > {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// The published result version appealed; it must be the latest version
  @BuiltValueField(wireName: r'result_version_id')
  String get resultVersionId;

  @BuiltValueField(wireName: r'grounds')
  String get grounds;

  PlacementResultAppealOpenDto._();

  factory PlacementResultAppealOpenDto([
    void updates(PlacementResultAppealOpenDtoBuilder b),
  ]) = _$PlacementResultAppealOpenDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementResultAppealOpenDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementResultAppealOpenDto> get serializer =>
      _$PlacementResultAppealOpenDtoSerializer();
}

class _$PlacementResultAppealOpenDtoSerializer
    implements PrimitiveSerializer<PlacementResultAppealOpenDto> {
  @override
  final Iterable<Type> types = const [
    PlacementResultAppealOpenDto,
    _$PlacementResultAppealOpenDto,
  ];

  @override
  final String wireName = r'PlacementResultAppealOpenDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementResultAppealOpenDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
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
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementResultAppealOpenDto object, {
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
    required PlacementResultAppealOpenDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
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
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementResultAppealOpenDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementResultAppealOpenDtoBuilder();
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
