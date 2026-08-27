//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:brightpath_api/src/model/platform_payment_issue_tenant_response_dto.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'platform_dashboard_payment_issues_response_dto.g.dart';

/// PlatformDashboardPaymentIssuesResponseDto
///
/// Properties:
/// * [count]
/// * [tenants]
@BuiltValue()
abstract class PlatformDashboardPaymentIssuesResponseDto
    implements
        Built<
          PlatformDashboardPaymentIssuesResponseDto,
          PlatformDashboardPaymentIssuesResponseDtoBuilder
        > {
  @BuiltValueField(wireName: r'count')
  num get count;

  @BuiltValueField(wireName: r'tenants')
  BuiltList<PlatformPaymentIssueTenantResponseDto> get tenants;

  PlatformDashboardPaymentIssuesResponseDto._();

  factory PlatformDashboardPaymentIssuesResponseDto([
    void updates(PlatformDashboardPaymentIssuesResponseDtoBuilder b),
  ]) = _$PlatformDashboardPaymentIssuesResponseDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PlatformDashboardPaymentIssuesResponseDtoBuilder b) =>
      b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PlatformDashboardPaymentIssuesResponseDto> get serializer =>
      _$PlatformDashboardPaymentIssuesResponseDtoSerializer();
}

class _$PlatformDashboardPaymentIssuesResponseDtoSerializer
    implements PrimitiveSerializer<PlatformDashboardPaymentIssuesResponseDto> {
  @override
  final Iterable<Type> types = const [
    PlatformDashboardPaymentIssuesResponseDto,
    _$PlatformDashboardPaymentIssuesResponseDto,
  ];

  @override
  final String wireName = r'PlatformDashboardPaymentIssuesResponseDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PlatformDashboardPaymentIssuesResponseDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'count';
    yield serializers.serialize(
      object.count,
      specifiedType: const FullType(num),
    );
    yield r'tenants';
    yield serializers.serialize(
      object.tenants,
      specifiedType: const FullType(BuiltList, [
        FullType(PlatformPaymentIssueTenantResponseDto),
      ]),
    );
  }

  @override
  Object serialize(
    Serializers serializers,
    PlatformDashboardPaymentIssuesResponseDto object, {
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
    required PlatformDashboardPaymentIssuesResponseDtoBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'count':
          final valueDes =
              serializers.deserialize(value, specifiedType: const FullType(num))
                  as num;
          result.count = valueDes;
          break;
        case r'tenants':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(BuiltList, [
                      FullType(PlatformPaymentIssueTenantResponseDto),
                    ]),
                  )
                  as BuiltList<PlatformPaymentIssueTenantResponseDto>;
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
  PlatformDashboardPaymentIssuesResponseDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PlatformDashboardPaymentIssuesResponseDtoBuilder();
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
