//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_read_capability_dto.g.dart';

/// DurableProcessReadCapabilityDto
///
/// Properties:
/// * [url] - Short-lived provider URL (never persist it)
/// * [expiresAt]
@BuiltValue()
abstract class DurableProcessReadCapabilityDto
    implements
        Built<
          DurableProcessReadCapabilityDto,
          DurableProcessReadCapabilityDtoBuilder
        > {
  /// Short-lived provider URL (never persist it)
  @BuiltValueField(wireName: r'url')
  String get url;

  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  DurableProcessReadCapabilityDto._();

  factory DurableProcessReadCapabilityDto([
    void updates(DurableProcessReadCapabilityDtoBuilder b),
  ]) = _$DurableProcessReadCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessReadCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessReadCapabilityDto> get serializer =>
      _$DurableProcessReadCapabilityDtoSerializer();
}

class _$DurableProcessReadCapabilityDtoSerializer
    implements PrimitiveSerializer<DurableProcessReadCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessReadCapabilityDto,
    _$DurableProcessReadCapabilityDto,
  ];

  @override
  final String wireName = r'DurableProcessReadCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessReadCapabilityDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'url';
    yield serializers.serialize(
      object.url,
      specifiedType: const FullType(String),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    DurableProcessReadCapabilityDto object, {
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
    required DurableProcessReadCapabilityDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'url':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.url = valueDes;
          break;
        case r'expires_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.expiresAt = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  DurableProcessReadCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessReadCapabilityDtoBuilder();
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
