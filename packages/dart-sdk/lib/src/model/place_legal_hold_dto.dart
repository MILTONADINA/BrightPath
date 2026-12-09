//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'place_legal_hold_dto.g.dart';

/// PlaceLegalHoldDto
///
/// Properties:
/// * [intentId] - Client-generated intent id
/// * [reason] - Why the hold is placed
@BuiltValue()
abstract class PlaceLegalHoldDto
    implements Built<PlaceLegalHoldDto, PlaceLegalHoldDtoBuilder> {
  /// Client-generated intent id
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Why the hold is placed
  @BuiltValueField(wireName: r'reason')
  String get reason;

  PlaceLegalHoldDto._();

  factory PlaceLegalHoldDto([void updates(PlaceLegalHoldDtoBuilder b)]) =
      _$PlaceLegalHoldDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlaceLegalHoldDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlaceLegalHoldDto> get serializer =>
      _$PlaceLegalHoldDtoSerializer();
}

class _$PlaceLegalHoldDtoSerializer
    implements PrimitiveSerializer<PlaceLegalHoldDto> {
  @override
  final Iterable<Type> types = const [PlaceLegalHoldDto, _$PlaceLegalHoldDto];

  @override
  final String wireName = r'PlaceLegalHoldDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlaceLegalHoldDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    PlaceLegalHoldDto object, {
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
    required PlaceLegalHoldDtoBuilder result,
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
  PlaceLegalHoldDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlaceLegalHoldDtoBuilder();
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
