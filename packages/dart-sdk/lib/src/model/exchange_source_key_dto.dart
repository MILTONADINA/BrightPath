//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_source_key_dto.g.dart';

/// ExchangeSourceKeyDto
///
/// Properties:
/// * [sourceRef]
/// * [sourceVersion]
@BuiltValue()
abstract class ExchangeSourceKeyDto
    implements Built<ExchangeSourceKeyDto, ExchangeSourceKeyDtoBuilder> {
  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  ExchangeSourceKeyDto._();

  factory ExchangeSourceKeyDto([void updates(ExchangeSourceKeyDtoBuilder b)]) =
      _$ExchangeSourceKeyDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeSourceKeyDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeSourceKeyDto> get serializer =>
      _$ExchangeSourceKeyDtoSerializer();
}

class _$ExchangeSourceKeyDtoSerializer
    implements PrimitiveSerializer<ExchangeSourceKeyDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeSourceKeyDto,
    _$ExchangeSourceKeyDto
  ];

  @override
  final String wireName = r'ExchangeSourceKeyDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeSourceKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'source_ref';
    yield serializers.serialize(
      object.sourceRef,
      specifiedType: const FullType(String),
    );
    yield r'source_version';
    yield serializers.serialize(
      object.sourceVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeSourceKeyDto object, {
    FullType specifiedType = FullType.unspecified,
  }) {
    return _serializeProperties(serializers, object,
            specifiedType: specifiedType)
        .toList();
  }

  void _deserializeProperties(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
    required List<Object?> serializedList,
    required ExchangeSourceKeyDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'source_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.sourceRef = valueDes;
          break;
        case r'source_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.sourceVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeSourceKeyDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeSourceKeyDtoBuilder();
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
