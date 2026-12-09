//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'saas_lifecycle_renewal_due_row_dto.g.dart';

/// SaasLifecycleRenewalDueRowDto
///
/// Properties:
/// * [subscriptionId]
/// * [tenantId]
/// * [tenantName]
/// * [status]
/// * [version]
/// * [timezone]
/// * [currentTermNo]
/// * [currentPeriodEnd]
/// * [nextTermNo]
@BuiltValue()
abstract class SaasLifecycleRenewalDueRowDto
    implements
        Built<
          SaasLifecycleRenewalDueRowDto,
          SaasLifecycleRenewalDueRowDtoBuilder
        > {
  @BuiltValueField(wireName: r'subscription_id')
  String get subscriptionId;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'tenant_name')
  String? get tenantName;

  @BuiltValueField(wireName: r'status')
  String get status;

  @BuiltValueField(wireName: r'version')
  num get version;

  @BuiltValueField(wireName: r'timezone')
  String? get timezone;

  @BuiltValueField(wireName: r'current_term_no')
  num? get currentTermNo;

  @BuiltValueField(wireName: r'current_period_end')
  DateTime? get currentPeriodEnd;

  @BuiltValueField(wireName: r'next_term_no')
  num get nextTermNo;

  SaasLifecycleRenewalDueRowDto._();

  factory SaasLifecycleRenewalDueRowDto([
    void updates(SaasLifecycleRenewalDueRowDtoBuilder b),
  ]) = _$SaasLifecycleRenewalDueRowDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(SaasLifecycleRenewalDueRowDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<SaasLifecycleRenewalDueRowDto> get serializer =>
      _$SaasLifecycleRenewalDueRowDtoSerializer();
}

class _$SaasLifecycleRenewalDueRowDtoSerializer
    implements PrimitiveSerializer<SaasLifecycleRenewalDueRowDto> {
  @override
  final Iterable<Type> types = const [
    SaasLifecycleRenewalDueRowDto,
    _$SaasLifecycleRenewalDueRowDto,
  ];

  @override
  final String wireName = r'SaasLifecycleRenewalDueRowDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    SaasLifecycleRenewalDueRowDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'subscription_id';
    yield serializers.serialize(
      object.subscriptionId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_name';
    yield object.tenantName == null
        ? null
        : serializers.serialize(
            object.tenantName,
            specifiedType: const FullType.nullable(String),
          );
    yield r'status';
    yield serializers.serialize(
      object.status,
      specifiedType: const FullType(String),
    );
    yield r'version';
    yield serializers.serialize(
      object.version,
      specifiedType: const FullType(num),
    );
    yield r'timezone';
    yield object.timezone == null
        ? null
        : serializers.serialize(
            object.timezone,
            specifiedType: const FullType.nullable(String),
          );
    yield r'current_term_no';
    yield object.currentTermNo == null
        ? null
        : serializers.serialize(
            object.currentTermNo,
            specifiedType: const FullType.nullable(num),
          );
    yield r'current_period_end';
    yield object.currentPeriodEnd == null
        ? null
        : serializers.serialize(
            object.currentPeriodEnd,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'next_term_no';
    yield serializers.serialize(
      object.nextTermNo,
      specifiedType: const FullType(num),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    SaasLifecycleRenewalDueRowDto object, {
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
    required SaasLifecycleRenewalDueRowDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'subscription_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.subscriptionId = valueDes;
          break;
        case r'tenant_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.tenantId = valueDes;
          break;
        case r'tenant_name':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.tenantName = valueDes;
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
        case r'version':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.version = valueDes;
          break;
        case r'timezone':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.timezone = valueDes;
          break;
        case r'current_term_no':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(num),
                  )
                  as num?;
          if (valueDes == null) continue;
          result.currentTermNo = valueDes;
          break;
        case r'current_period_end':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.currentPeriodEnd = valueDes;
          break;
        case r'next_term_no':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.nextTermNo = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  SaasLifecycleRenewalDueRowDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = SaasLifecycleRenewalDueRowDtoBuilder();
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
