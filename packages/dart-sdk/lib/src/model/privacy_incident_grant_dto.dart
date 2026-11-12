//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_collection/built_collection.dart';
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'privacy_incident_grant_dto.g.dart';

/// PrivacyIncidentGrantDto
///
/// Properties:
/// * [intentId]
/// * [granteeId]
/// * [purposes]
/// * [expiresAt] - Mandatory expiry (time-bounded grant)
/// * [reason]
/// * [contentTenantId] - Exact tenant for READ_SCHOOL_CONTENT
/// * [contentOrganizationId] - Exact school leaf for READ_SCHOOL_CONTENT
@BuiltValue()
abstract class PrivacyIncidentGrantDto
    implements Built<PrivacyIncidentGrantDto, PrivacyIncidentGrantDtoBuilder> {
  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'grantee_id')
  String get granteeId;

  @BuiltValueField(wireName: r'purposes')
  BuiltList<PrivacyIncidentGrantDtoPurposesEnum> get purposes;
  // enum purposesEnum {  VIEW_INCIDENT,  HANDLE_INCIDENT,  READ_SCHOOL_CONTENT,  };

  /// Mandatory expiry (time-bounded grant)
  @BuiltValueField(wireName: r'expires_at')
  DateTime get expiresAt;

  @BuiltValueField(wireName: r'reason')
  String get reason;

  /// Exact tenant for READ_SCHOOL_CONTENT
  @BuiltValueField(wireName: r'content_tenant_id')
  String? get contentTenantId;

  /// Exact school leaf for READ_SCHOOL_CONTENT
  @BuiltValueField(wireName: r'content_organization_id')
  String? get contentOrganizationId;

  PrivacyIncidentGrantDto._();

  factory PrivacyIncidentGrantDto([
    void updates(PrivacyIncidentGrantDtoBuilder b),
  ]) = _$PrivacyIncidentGrantDto;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(PrivacyIncidentGrantDtoBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<PrivacyIncidentGrantDto> get serializer =>
      _$PrivacyIncidentGrantDtoSerializer();
}

class _$PrivacyIncidentGrantDtoSerializer
    implements PrimitiveSerializer<PrivacyIncidentGrantDto> {
  @override
  final Iterable<Type> types = const [
    PrivacyIncidentGrantDto,
    _$PrivacyIncidentGrantDto,
  ];

  @override
  final String wireName = r'PrivacyIncidentGrantDto';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    PrivacyIncidentGrantDto object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'grantee_id';
    yield serializers.serialize(
      object.granteeId,
      specifiedType: const FullType(String),
    );
    yield r'purposes';
    yield serializers.serialize(
      object.purposes,
      specifiedType: const FullType(BuiltList, [
        FullType(PrivacyIncidentGrantDtoPurposesEnum),
      ]),
    );
    yield r'expires_at';
    yield serializers.serialize(
      object.expiresAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'reason';
    yield serializers.serialize(
      object.reason,
      specifiedType: const FullType(String),
    );
    if (object.contentTenantId != null) {
      yield r'content_tenant_id';
      yield serializers.serialize(
        object.contentTenantId,
        specifiedType: const FullType(String),
      );
    }
    if (object.contentOrganizationId != null) {
      yield r'content_organization_id';
      yield serializers.serialize(
        object.contentOrganizationId,
        specifiedType: const FullType(String),
      );
    }
  }

  @override
  Object serialize(
    Serializers serializers,
    PrivacyIncidentGrantDto object, {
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
    required PrivacyIncidentGrantDtoBuilder result,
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
        case r'grantee_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.granteeId = valueDes;
          break;
        case r'purposes':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(BuiltList, [
              FullType(PrivacyIncidentGrantDtoPurposesEnum),
            ]),
          ) as BuiltList<PrivacyIncidentGrantDtoPurposesEnum>;
          result.purposes.replace(valueDes);
          break;
        case r'expires_at':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(DateTime),
          ) as DateTime;
          result.expiresAt = valueDes;
          break;
        case r'reason':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.reason = valueDes;
          break;
        case r'content_tenant_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contentTenantId = valueDes;
          break;
        case r'content_organization_id':
          final valueDes = serializers.deserialize(
            value,
            specifiedType: const FullType(String),
          ) as String;
          result.contentOrganizationId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  PrivacyIncidentGrantDto deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = PrivacyIncidentGrantDtoBuilder();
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

class PrivacyIncidentGrantDtoPurposesEnum extends EnumClass {
  @BuiltValueEnumConst(wireName: r'VIEW_INCIDENT')
  static const PrivacyIncidentGrantDtoPurposesEnum VIEW_INCIDENT =
      _$privacyIncidentGrantDtoPurposesEnum_VIEW_INCIDENT;
  @BuiltValueEnumConst(wireName: r'HANDLE_INCIDENT')
  static const PrivacyIncidentGrantDtoPurposesEnum HANDLE_INCIDENT =
      _$privacyIncidentGrantDtoPurposesEnum_HANDLE_INCIDENT;
  @BuiltValueEnumConst(wireName: r'READ_SCHOOL_CONTENT')
  static const PrivacyIncidentGrantDtoPurposesEnum READ_SCHOOL_CONTENT =
      _$privacyIncidentGrantDtoPurposesEnum_READ_SCHOOL_CONTENT;

  static Serializer<PrivacyIncidentGrantDtoPurposesEnum> get serializer =>
      _$privacyIncidentGrantDtoPurposesEnumSerializer;

  const PrivacyIncidentGrantDtoPurposesEnum._(String name) : super(name);

  static BuiltSet<PrivacyIncidentGrantDtoPurposesEnum> get values =>
      _$privacyIncidentGrantDtoPurposesEnumValues;
  static PrivacyIncidentGrantDtoPurposesEnum valueOf(String name) =>
      _$privacyIncidentGrantDtoPurposesEnumValueOf(name);
}
