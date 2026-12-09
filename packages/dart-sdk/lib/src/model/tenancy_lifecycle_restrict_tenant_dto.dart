//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'tenancy_lifecycle_restrict_tenant_dto.g.dart';

/// TenancyLifecycleRestrictTenantDto
///
/// Properties:
/// * [kind]
/// * [effectiveAt] - Explicit effective time. A past time is recorded as the server commit time (never backdated).
/// * [reason]
/// * [intentId] - Stable client intent id (1-128 chars)
@BuiltValue()
abstract class TenancyLifecycleRestrictTenantDto
    implements
        Built<
          TenancyLifecycleRestrictTenantDto,
          TenancyLifecycleRestrictTenantDtoBuilder
        > {
  @BuiltValueField(wireName: r'kind')
  TenancyLifecycleRestrictTenantDtoKindEnum get kind;
  // enum kindEnum {  restrict,  suspend,  };

  /// Explicit effective time. A past time is recorded as the server commit time (never backdated).
  @BuiltValueField(wireName: r'effective_at')
  DateTime get effectiveAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Stable client intent id (1-128 chars)
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  TenancyLifecycleRestrictTenantDto._();

  factory TenancyLifecycleRestrictTenantDto([
    void updates(TenancyLifecycleRestrictTenantDtoBuilder b),
  ]) = _$TenancyLifecycleRestrictTenantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(TenancyLifecycleRestrictTenantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<TenancyLifecycleRestrictTenantDto> get serializer =>
      _$TenancyLifecycleRestrictTenantDtoSerializer();
}

class _$TenancyLifecycleRestrictTenantDtoSerializer
    implements PrimitiveSerializer<TenancyLifecycleRestrictTenantDto> {
  @override
  final Iterable<Type> types = const [
    TenancyLifecycleRestrictTenantDto,
    _$TenancyLifecycleRestrictTenantDto,
  ];

  @override
  final String wireName = r'TenancyLifecycleRestrictTenantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    TenancyLifecycleRestrictTenantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'kind';
    yield serializers.serialize(
      object.kind,
      specifiedType: const FullType(TenancyLifecycleRestrictTenantDtoKindEnum),
    );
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
    TenancyLifecycleRestrictTenantDto object, {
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
    required TenancyLifecycleRestrictTenantDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'kind':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(
                      TenancyLifecycleRestrictTenantDtoKindEnum,
                    ),
                  )
                  as TenancyLifecycleRestrictTenantDtoKindEnum;
          result.kind = valueDes;
          break;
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
  TenancyLifecycleRestrictTenantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = TenancyLifecycleRestrictTenantDtoBuilder();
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

class TenancyLifecycleRestrictTenantDtoKindEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'restrict')
  static const TenancyLifecycleRestrictTenantDtoKindEnum restrict =
      _$tenancyLifecycleRestrictTenantDtoKindEnum_restrict;
  @BuiltValueEnumConst(wireName: r'suspend')
  static const TenancyLifecycleRestrictTenantDtoKindEnum suspend =
      _$tenancyLifecycleRestrictTenantDtoKindEnum_suspend;

  static Serializer<TenancyLifecycleRestrictTenantDtoKindEnum> get serializer =>
      _$tenancyLifecycleRestrictTenantDtoKindEnumSerializer;

  const TenancyLifecycleRestrictTenantDtoKindEnum._(String name) : super(name);

  static BuiltSet<TenancyLifecycleRestrictTenantDtoKindEnum> get values =>
      _$tenancyLifecycleRestrictTenantDtoKindEnumValues;
  static TenancyLifecycleRestrictTenantDtoKindEnum valueOf(String name) =>
      _$tenancyLifecycleRestrictTenantDtoKindEnumValueOf(name);
}
