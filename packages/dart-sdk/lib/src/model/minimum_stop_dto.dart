//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'minimum_stop_dto.g.dart';

/// MinimumStopDto
///
/// Properties:
/// * [order]
/// * [label] - Coarse stop label
/// * [pickupTime]
/// * [dropoffTime]
@BuiltValue()
abstract class MinimumStopDto
    implements Built<MinimumStopDto, MinimumStopDtoBuilder> {
  @BuiltValueField(wireName: r'order')
  num get order;

  /// Coarse stop label
  @BuiltValueField(wireName: r'label')
  String get label;

  @BuiltValueField(wireName: r'pickupTime')
  String? get pickupTime;

  @BuiltValueField(wireName: r'dropoffTime')
  String? get dropoffTime;

  MinimumStopDto._();

  factory MinimumStopDto([void updates(MinimumStopDtoBuilder b)]) =
      _$MinimumStopDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(MinimumStopDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<MinimumStopDto> get serializer =>
      _$MinimumStopDtoSerializer();
}

class _$MinimumStopDtoSerializer
    implements PrimitiveSerializer<MinimumStopDto> {
  @override
  final Iterable<Type> types = const [MinimumStopDto, _$MinimumStopDto];

  @override
  final String wireName = r'MinimumStopDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    MinimumStopDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'order';
    yield serializers.serialize(
      object.order,
      specifiedType: const FullType(num),
    );
    yield r'label';
    yield serializers.serialize(
      object.label,
      specifiedType: const FullType(String),
    );
    yield r'pickupTime';
    yield object.pickupTime == null
        ? null
        : serializers.serialize(
            object.pickupTime,
            specifiedType: const FullType.nullable(String),
          );
    yield r'dropoffTime';
    yield object.dropoffTime == null
        ? null
        : serializers.serialize(
            object.dropoffTime,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    MinimumStopDto object, {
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
    required MinimumStopDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'order':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.order = valueDes;
          break;
        case r'label':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.label = valueDes;
          break;
        case r'pickupTime':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.pickupTime = valueDes;
          break;
        case r'dropoffTime':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.dropoffTime = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  MinimumStopDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = MinimumStopDtoBuilder();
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
