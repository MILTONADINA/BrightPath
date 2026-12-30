//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'cohort_profiles_membership_publish_dto.g.dart';

/// CohortProfilesMembershipPublishDto
///
/// Properties:
/// * [intentId] - Stable intent id; a replay with a different body is refused
/// * [tenantId] - Tenant of the draft; another tenant finds no draft
/// * [receiptRef] - Reference of the signed change receipt for this draft
/// * [effectiveFrom] - ISO 8601 time, now or later; default: publication time
@BuiltValue()
abstract class CohortProfilesMembershipPublishDto
    implements
        Built<CohortProfilesMembershipPublishDto,
            CohortProfilesMembershipPublishDtoBuilder> {
  /// Stable intent id; a replay with a different body is refused
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  /// Tenant of the draft; another tenant finds no draft
  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  /// Reference of the signed change receipt for this draft
  @BuiltValueField(wireName: r'receipt_ref')
  String get receiptRef;

  /// ISO 8601 time, now or later; default: publication time
  @BuiltValueField(wireName: r'effective_from')
  String? get effectiveFrom;

  CohortProfilesMembershipPublishDto._();

  factory CohortProfilesMembershipPublishDto(
          [void updates(CohortProfilesMembershipPublishDtoBuilder b)]) =
      _$CohortProfilesMembershipPublishDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(CohortProfilesMembershipPublishDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<CohortProfilesMembershipPublishDto> get serializer =>
      _$CohortProfilesMembershipPublishDtoSerializer();
}

class _$CohortProfilesMembershipPublishDtoSerializer
    implements PrimitiveSerializer<CohortProfilesMembershipPublishDto> {
  @override
  final Iterable<Type> types = const [
    CohortProfilesMembershipPublishDto,
    _$CohortProfilesMembershipPublishDto
  ];

  @override
  final String wireName = r'CohortProfilesMembershipPublishDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    CohortProfilesMembershipPublishDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'receipt_ref';
    yield serializers.serialize(
      object.receiptRef,
      specifiedType: const FullType(String),
    );
    if (object.effectiveFrom != null) {
      yield r'effective_from';
      yield serializers.serialize(
        object.effectiveFrom,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    CohortProfilesMembershipPublishDto object, {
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
    required CohortProfilesMembershipPublishDtoBuilder result,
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
        case r'tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.tenantId = valueDes;
          break;
        case r'receipt_ref':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.receiptRef = valueDes;
          break;
        case r'effective_from':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.effectiveFrom = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  CohortProfilesMembershipPublishDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = CohortProfilesMembershipPublishDtoBuilder();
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
