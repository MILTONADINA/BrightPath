//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'exchange_decision_view_dto.g.dart';

/// ExchangeDecisionViewDto
///
/// Properties:
/// * [decision]
/// * [decisionVersion]
@BuiltValue()
abstract class ExchangeDecisionViewDto
    implements Built<ExchangeDecisionViewDto, ExchangeDecisionViewDtoBuilder> {
  @BuiltValueField(wireName: r'decision')
  String get decision;

  @BuiltValueField(wireName: r'decision_version')
  num get decisionVersion;

  ExchangeDecisionViewDto._();

  factory ExchangeDecisionViewDto(
          [void updates(ExchangeDecisionViewDtoBuilder b)]) =
      _$ExchangeDecisionViewDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(ExchangeDecisionViewDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<ExchangeDecisionViewDto> get serializer =>
      _$ExchangeDecisionViewDtoSerializer();
}

class _$ExchangeDecisionViewDtoSerializer
    implements PrimitiveSerializer<ExchangeDecisionViewDto> {
  @override
  final Iterable<Type> types = const [
    ExchangeDecisionViewDto,
    _$ExchangeDecisionViewDto
  ];

  @override
  final String wireName = r'ExchangeDecisionViewDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    ExchangeDecisionViewDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'decision';
    yield serializers.serialize(
      object.decision,
      specifiedType: const FullType(String),
    );
    yield r'decision_version';
    yield serializers.serialize(
      object.decisionVersion,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    ExchangeDecisionViewDto object, {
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
    required ExchangeDecisionViewDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'decision':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.decision = valueDes;
          break;
        case r'decision_version':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(num),
          ) as num;
          result.decisionVersion = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  ExchangeDecisionViewDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = ExchangeDecisionViewDtoBuilder();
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
