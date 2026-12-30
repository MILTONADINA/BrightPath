//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_source_state_dto.g.dart';

/// ExchangeSourceStateDto
///
/// Properties:
/// * [state]
/// * [sourceRef]
/// * [sourceVersion]
@BuiltValue()
abstract class ExchangeSourceStateDto
    implements Built<ExchangeSourceStateDto, ExchangeSourceStateDtoBuilder> {
  @BuiltValueField(wireName: r'state')
  String get state;

  @BuiltValueField(wireName: r'source_ref')
  String get sourceRef;

  @BuiltValueField(wireName: r'source_version')
  num get sourceVersion;

  ExchangeSourceStateDto._();

  factory ExchangeSourceStateDto(
          [void updates(ExchangeSourceStateDtoBuilder b)]) =
      _$ExchangeSourceStateDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeSourceStateDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeSourceStateDto> get serializer =>
      _$ExchangeSourceStateDtoSerializer();
}

class _$ExchangeSourceStateDtoSerializer
    implements PrimitiveSerializer<ExchangeSourceStateDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeSourceStateDto,
    _$ExchangeSourceStateDto
  ];

  @override
  final String wireName = r'ExchangeSourceStateDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeSourceStateDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'state';
    yield serializers.serialize(
      object.state,
      specifiedType: const FullType(String),
    );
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
    ExchangeSourceStateDto object, {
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
    required ExchangeSourceStateDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'state':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.state = valueDes;
          break;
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
  ExchangeSourceStateDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeSourceStateDtoBuilder();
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
