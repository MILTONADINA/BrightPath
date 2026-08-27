//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:brightpath_api/src/model/platform_payment_issue_tenant_name_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_payment_issue_tenant_response_dto.g.dart';

/// PlatformPaymentIssueTenantResponseDto
///
/// Properties:
/// * [tenantId]
/// * [status]
/// * [currentPeriodEnd] - ISO date-time, or an empty string when absent
/// * [tenants]
@BuiltValue()
abstract class PlatformPaymentIssueTenantResponseDto
    implements
        Built<
          PlatformPaymentIssueTenantResponseDto,
          PlatformPaymentIssueTenantResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'status')
  String get status;

  /// ISO date-time, or an empty string when absent
  @BuiltValueField(wireName: r'current_period_end')
  String get currentPeriodEnd;

  @BuiltValueField(wireName: r'tenants')
  PlatformPaymentIssueTenantNameResponseDto? get tenants;

  PlatformPaymentIssueTenantResponseDto._();

  factory PlatformPaymentIssueTenantResponseDto([
    void updates(PlatformPaymentIssueTenantResponseDtoBuilder b),
  ]) = _$PlatformPaymentIssueTenantResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformPaymentIssueTenantResponseDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformPaymentIssueTenantResponseDto> get serializer =>
      _$PlatformPaymentIssueTenantResponseDtoSerializer();
}

class _$PlatformPaymentIssueTenantResponseDtoSerializer
    implements PrimitiveSerializer<PlatformPaymentIssueTenantResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformPaymentIssueTenantResponseDto,
    _$PlatformPaymentIssueTenantResponseDto,
  ];

  @override
  final String wireName = r'PlatformPaymentIssueTenantResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformPaymentIssueTenantResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'current_period_end';
    yield serializers.serialize(
      object.currentPeriodEnd,
      specifiedType: const FullType(String),
    );
    yield r'tenants';
    yield object.tenants == null
        ? null
        : serializers.serialize(
            object.tenants,
            specifiedType: const FullType.nullable(
              PlatformPaymentIssueTenantNameResponseDto,
            ),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformPaymentIssueTenantResponseDto object, {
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
    required PlatformPaymentIssueTenantResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'status':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.status = valueDes;
          break;
        case r'current_period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.currentPeriodEnd = valueDes;
          break;
        case r'tenants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(
                      PlatformPaymentIssueTenantNameResponseDto,
                    ),
                  )
                  as PlatformPaymentIssueTenantNameResponseDto?;
          if (valueDes == null) continue;
          result.tenants.replace(valueDes);
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PlatformPaymentIssueTenantResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformPaymentIssueTenantResponseDtoBuilder();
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
