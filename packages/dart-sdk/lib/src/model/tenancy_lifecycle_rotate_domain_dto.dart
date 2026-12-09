//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_rotate_domain_dto.g.dart';

/// TenancyLifecycleRotateDomainDto
///
/// Properties:
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleRotateDomainDto
    implements
        Built<
          TenancyLifecycleRotateDomainDto,
          TenancyLifecycleRotateDomainDtoBuilder
        > {
  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleRotateDomainDto._();

  factory TenancyLifecycleRotateDomainDto([
    void updates(TenancyLifecycleRotateDomainDtoBuilder b),
  ]) = _$TenancyLifecycleRotateDomainDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleRotateDomainDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleRotateDomainDto> get serializer =>
      _$TenancyLifecycleRotateDomainDtoSerializer();
}

class _$TenancyLifecycleRotateDomainDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleRotateDomainDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleRotateDomainDto,
    _$TenancyLifecycleRotateDomainDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleRotateDomainDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleRotateDomainDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    TenancyLifecycleRotateDomainDto object, {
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
    required TenancyLifecycleRotateDomainDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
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
  TenancyLifecycleRotateDomainDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleRotateDomainDtoBuilder();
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
