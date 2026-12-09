//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_remove_domain_dto.g.dart';

/// TenancyLifecycleRemoveDomainDto
///
/// Properties:
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleRemoveDomainDto
    implements
        Built<
          TenancyLifecycleRemoveDomainDto,
          TenancyLifecycleRemoveDomainDtoBuilder
        > {
  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleRemoveDomainDto._();

  factory TenancyLifecycleRemoveDomainDto([
    void updates(TenancyLifecycleRemoveDomainDtoBuilder b),
  ]) = _$TenancyLifecycleRemoveDomainDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleRemoveDomainDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleRemoveDomainDto> get serializer =>
      _$TenancyLifecycleRemoveDomainDtoSerializer();
}

class _$TenancyLifecycleRemoveDomainDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleRemoveDomainDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleRemoveDomainDto,
    _$TenancyLifecycleRemoveDomainDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleRemoveDomainDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleRemoveDomainDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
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
    TenancyLifecycleRemoveDomainDto object, {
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
    required TenancyLifecycleRemoveDomainDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  TenancyLifecycleRemoveDomainDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleRemoveDomainDtoBuilder();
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
