//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'governed_procurement_publish_dto.g.dart';

/// GovernedProcurementPublishDto
///
/// Properties:
/// * [intentId]
/// * [expectedPreviousId]
/// * [effectiveFrom]
/// * [reason]
@BuiltValue()
abstract class GovernedProcurementPublishDto
    implements
        Built<GovernedProcurementPublishDto,
            GovernedProcurementPublishDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'expected_previous_id')
  String? get expectedPreviousId;

  @BuiltValueField(wireName: r'effective_from')
  DateTime? get effectiveFrom;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  GovernedProcurementPublishDto._();

  factory GovernedProcurementPublishDto(
          [void updates(GovernedProcurementPublishDtoBuilder b)]) =
      _$GovernedProcurementPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(GovernedProcurementPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<GovernedProcurementPublishDto> get serializer =>
      _$GovernedProcurementPublishDtoSerializer();
}

class _$GovernedProcurementPublishDtoSerializer
    implements PrimitiveSerializer<GovernedProcurementPublishDto> {
  @override
  final Iterable<Type> types = const [
    GovernedProcurementPublishDto,
    _$GovernedProcurementPublishDto
  ];

  @override
  final String wireName = r'GovernedProcurementPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    GovernedProcurementPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'expected_previous_id';
    yield object.expectedPreviousId == null
        ? null
        : serializers.serialize(
            object.expectedPreviousId,
            specifiedType: const FullType.nullable(String),
          );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(DateTime),
      );
    }
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    GovernedProcurementPublishDto object, {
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
    required GovernedProcurementPublishDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'intent_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.intentId = valueDes;
          break;
        case r'expected_previous_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType.nullable(String),
          ) as String?;
          if (valueDes == null) continue;
          result.expectedPreviousId = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.effectiveFrom = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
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
  GovernedProcurementPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = GovernedProcurementPublishDtoBuilder();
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
