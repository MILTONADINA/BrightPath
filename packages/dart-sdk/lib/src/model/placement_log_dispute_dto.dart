//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'placement_log_dispute_dto.g.dart';

/// PlacementLogDisputeDto
///
/// Properties:
/// * [entryVersion]
/// * [intentId]
/// * [reason]
@BuiltValue()
abstract class PlacementLogDisputeDto
    implements Built<PlacementLogDisputeDto, PlacementLogDisputeDtoBuilder> {
  @BuiltValueField(wireName: r'entry_version')
  num get entryVersion;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlacementLogDisputeDto._();

  factory PlacementLogDisputeDto([
    void updates(PlacementLogDisputeDtoBuilder b),
  ]) = _$PlacementLogDisputeDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlacementLogDisputeDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlacementLogDisputeDto> get serializer =>
      _$PlacementLogDisputeDtoSerializer();
}

class _$PlacementLogDisputeDtoSerializer
    implements PrimitiveSerializer<PlacementLogDisputeDto> {
  @override
  final Iterable<Type> types = const [
    PlacementLogDisputeDto,
    _$PlacementLogDisputeDto,
  ];

  @override
  final String wireName = r'PlacementLogDisputeDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlacementLogDisputeDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'entry_version';
    yield serializers.serialize(
      object.entryVersion,
      specifiedType: const FullType(num),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlacementLogDisputeDto object, {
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
    required PlacementLogDisputeDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'entry_version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.entryVersion = valueDes;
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
        case r'reason':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.reason = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlacementLogDisputeDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlacementLogDisputeDtoBuilder();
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
