//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_budget_network_dto.g.dart';

/// CohortProfilesBudgetNetworkDto
///
/// Properties:
/// * [name]
/// * [downlinkKbps]
/// * [rttMs]
@BuiltValue()
abstract class CohortProfilesBudgetNetworkDto
    implements
        Built<
          CohortProfilesBudgetNetworkDto,
          CohortProfilesBudgetNetworkDtoBuilder
        > {
  @BuiltValueField(wireName: r'name')
  String? get name;

  @BuiltValueField(wireName: r'downlink_kbps')
  num? get downlinkKbps;

  @BuiltValueField(wireName: r'rtt_ms')
  num? get rttMs;

  CohortProfilesBudgetNetworkDto._();

  factory CohortProfilesBudgetNetworkDto([
    void updates(CohortProfilesBudgetNetworkDtoBuilder b),
  ]) = _$CohortProfilesBudgetNetworkDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesBudgetNetworkDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesBudgetNetworkDto> get serializer =>
      _$CohortProfilesBudgetNetworkDtoSerializer();
}

class _$CohortProfilesBudgetNetworkDtoSerializer
    implements PrimitiveSerializer<CohortProfilesBudgetNetworkDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesBudgetNetworkDto,
    _$CohortProfilesBudgetNetworkDto,
  ];

  @override
  final String wireName = r'CohortProfilesBudgetNetworkDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesBudgetNetworkDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    if (object.name != null) {
      yield r'name';
      yield serializers.serialize(
        object.name,
        specifiedType: const FullType(String),
      );
    }
    if (object.downlinkKbps != null) {
      yield r'downlink_kbps';
      yield serializers.serialize(
        object.downlinkKbps,
        specifiedType: const FullType(num),
      );
    }
    if (object.rttMs != null) {
      yield r'rtt_ms';
      yield serializers.serialize(
        object.rttMs,
        specifiedType: const FullType(num),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesBudgetNetworkDto object, {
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
    required CohortProfilesBudgetNetworkDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.name = valueDes;
          break;
        case r'downlink_kbps':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.downlinkKbps = valueDes;
          break;
        case r'rtt_ms':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.rttMs = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesBudgetNetworkDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesBudgetNetworkDtoBuilder();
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
