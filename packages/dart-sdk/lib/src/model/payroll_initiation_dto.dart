//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'payroll_initiation_dto.g.dart';

/// PayrollInitiationDto
///
/// Properties:
/// * [intentId] - Idempotency intent; the same run never accepts a second one
@BuiltValue()
abstract class PayrollInitiationDto
    implements Built<PayrollInitiationDto, PayrollInitiationDtoBuilder> {
  /// Idempotency intent; the same run never accepts a second one
  @BuiltValueField(wireName: r'intentId')
  String get intentId;

  PayrollInitiationDto._();

  factory PayrollInitiationDto([void updates(PayrollInitiationDtoBuilder b)]) =
      _$PayrollInitiationDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PayrollInitiationDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PayrollInitiationDto> get serializer =>
      _$PayrollInitiationDtoSerializer();
}

class _$PayrollInitiationDtoSerializer
    implements PrimitiveSerializer<PayrollInitiationDto> {
  @override
  final Iterable<Type> types = const [
    PayrollInitiationDto,
    _$PayrollInitiationDto,
  ];

  @override
  final String wireName = r'PayrollInitiationDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PayrollInitiationDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intentId';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PayrollInitiationDto object, {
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
    required PayrollInitiationDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intentId':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.intentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PayrollInitiationDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PayrollInitiationDtoBuilder();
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
