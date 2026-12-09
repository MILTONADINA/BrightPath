//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'durable_process_file_capability_dto.g.dart';

/// DurableProcessFileCapabilityDto
///
/// Properties:
/// * [url] - One-purpose transfer URL. A credential: hold it in request-lifetime memory only; never persist, log or share it.
/// * [expiresAt] - Capability expiry
@BuiltValue()
abstract class DurableProcessFileCapabilityDto
    implements
        Built<
          DurableProcessFileCapabilityDto,
          DurableProcessFileCapabilityDtoBuilder
        > {
  /// One-purpose transfer URL. A credential: hold it in request-lifetime memory only; never persist, log or share it.
  @BuiltValueField(wireName: r'url')
  String get url;

  /// Capability expiry
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  DurableProcessFileCapabilityDto._();

  factory DurableProcessFileCapabilityDto([
    void updates(DurableProcessFileCapabilityDtoBuilder b),
  ]) = _$DurableProcessFileCapabilityDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(DurableProcessFileCapabilityDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<DurableProcessFileCapabilityDto> get serializer =>
      _$DurableProcessFileCapabilityDtoSerializer();
}

class _$DurableProcessFileCapabilityDtoSerializer
    implements PrimitiveSerializer<DurableProcessFileCapabilityDto> {
  @override
  final Iterable<Type> types = const [
    DurableProcessFileCapabilityDto,
    _$DurableProcessFileCapabilityDto,
  ];

  @override
  final String wireName = r'DurableProcessFileCapabilityDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    DurableProcessFileCapabilityDto object, {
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
    DurableProcessFileCapabilityDto object, {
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
    required DurableProcessFileCapabilityDtoBuilder result,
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
  DurableProcessFileCapabilityDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = DurableProcessFileCapabilityDtoBuilder();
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
