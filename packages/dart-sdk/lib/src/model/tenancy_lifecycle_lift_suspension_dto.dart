//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_lift_suspension_dto.g.dart';

/// TenancyLifecycleLiftSuspensionDto
///
/// Properties:
/// * [effectiveAt]
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleLiftSuspensionDto
    implements
        Built<
          TenancyLifecycleLiftSuspensionDto,
          TenancyLifecycleLiftSuspensionDtoBuilder
        > {
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleLiftSuspensionDto._();

  factory TenancyLifecycleLiftSuspensionDto([
    void updates(TenancyLifecycleLiftSuspensionDtoBuilder b),
  ]) = _$TenancyLifecycleLiftSuspensionDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleLiftSuspensionDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleLiftSuspensionDto> get serializer =>
      _$TenancyLifecycleLiftSuspensionDtoSerializer();
}

class _$TenancyLifecycleLiftSuspensionDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleLiftSuspensionDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleLiftSuspensionDto,
    _$TenancyLifecycleLiftSuspensionDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleLiftSuspensionDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleLiftSuspensionDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'effective_at';
    yield serializers.serialize(
      object.effectiveAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleLiftSuspensionDto object, {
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
    required TenancyLifecycleLiftSuspensionDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'effective_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.effectiveAt = valueDes;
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
        case r'intent_id':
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
  TenancyLifecycleLiftSuspensionDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleLiftSuspensionDtoBuilder();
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
