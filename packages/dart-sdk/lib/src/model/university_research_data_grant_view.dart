//
// AUTO-GENERATED FILE, DO NOT MODIFY!
//

// ignore_for_file: unused_element
import 'package:built_value/built_value.dart';
import 'package:built_value/serializer.dart';

part 'university_research_data_grant_view.g.dart';

/// UniversityResearchDataGrantView
///
/// Properties:
/// * [id]
/// * [tenantId]
/// * [organizationId]
/// * [projectId]
/// * [holderUserId]
/// * [purpose]
/// * [active]
/// * [grantedBy]
/// * [grantedAt]
/// * [intentId]
/// * [validTo]
/// * [revokedAt]
/// * [revokedBy]
/// * [revokeIntentId]
@BuiltValue()
abstract class UniversityResearchDataGrantView
    implements
        Built<
          UniversityResearchDataGrantView,
          UniversityResearchDataGrantViewBuilder
        > {
  @BuiltValueField(wireName: r'id')
  String get id;

  @BuiltValueField(wireName: r'tenant_id')
  String get tenantId;

  @BuiltValueField(wireName: r'organization_id')
  String get organizationId;

  @BuiltValueField(wireName: r'project_id')
  String get projectId;

  @BuiltValueField(wireName: r'holder_user_id')
  String get holderUserId;

  @BuiltValueField(wireName: r'purpose')
  String get purpose;

  @BuiltValueField(wireName: r'active')
  bool get active;

  @BuiltValueField(wireName: r'granted_by')
  String get grantedBy;

  @BuiltValueField(wireName: r'granted_at')
  DateTime get grantedAt;

  @BuiltValueField(wireName: r'intent_id')
  String get intentId;

  @BuiltValueField(wireName: r'valid_to')
  DateTime? get validTo;

  @BuiltValueField(wireName: r'revoked_at')
  DateTime? get revokedAt;

  @BuiltValueField(wireName: r'revoked_by')
  String? get revokedBy;

  @BuiltValueField(wireName: r'revoke_intent_id')
  String? get revokeIntentId;

  UniversityResearchDataGrantView._();

  factory UniversityResearchDataGrantView([
    void updates(UniversityResearchDataGrantViewBuilder b),
  ]) = _$UniversityResearchDataGrantView;

  @BuiltValueHook(initializeBuilder: true)
  static void _defaults(UniversityResearchDataGrantViewBuilder b) => b;

  @BuiltValueSerializer(custom: true)
  static Serializer<UniversityResearchDataGrantView> get serializer =>
      _$UniversityResearchDataGrantViewSerializer();
}

class _$UniversityResearchDataGrantViewSerializer
    implements PrimitiveSerializer<UniversityResearchDataGrantView> {
  @override
  final Iterable<Type> types = const [
    UniversityResearchDataGrantView,
    _$UniversityResearchDataGrantView,
  ];

  @override
  final String wireName = r'UniversityResearchDataGrantView';

  Iterable<Object?> _serializeProperties(
    Serializers serializers,
    UniversityResearchDataGrantView object, {
    FullType specifiedType = FullType.unspecified,
  }) sync* {
    yield r'id';
    yield serializers.serialize(
      object.id,
      specifiedType: const FullType(String),
    );
    yield r'tenant_id';
    yield serializers.serialize(
      object.tenantId,
      specifiedType: const FullType(String),
    );
    yield r'organization_id';
    yield serializers.serialize(
      object.organizationId,
      specifiedType: const FullType(String),
    );
    yield r'project_id';
    yield serializers.serialize(
      object.projectId,
      specifiedType: const FullType(String),
    );
    yield r'holder_user_id';
    yield serializers.serialize(
      object.holderUserId,
      specifiedType: const FullType(String),
    );
    yield r'purpose';
    yield serializers.serialize(
      object.purpose,
      specifiedType: const FullType(String),
    );
    yield r'active';
    yield serializers.serialize(
      object.active,
      specifiedType: const FullType(bool),
    );
    yield r'granted_by';
    yield serializers.serialize(
      object.grantedBy,
      specifiedType: const FullType(String),
    );
    yield r'granted_at';
    yield serializers.serialize(
      object.grantedAt,
      specifiedType: const FullType(DateTime),
    );
    yield r'intent_id';
    yield serializers.serialize(
      object.intentId,
      specifiedType: const FullType(String),
    );
    yield r'valid_to';
    yield object.validTo == null
        ? null
        : serializers.serialize(
            object.validTo,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'revoked_at';
    yield object.revokedAt == null
        ? null
        : serializers.serialize(
            object.revokedAt,
            specifiedType: const FullType.nullable(DateTime),
          );
    yield r'revoked_by';
    yield object.revokedBy == null
        ? null
        : serializers.serialize(
            object.revokedBy,
            specifiedType: const FullType.nullable(String),
          );
    yield r'revoke_intent_id';
    yield object.revokeIntentId == null
        ? null
        : serializers.serialize(
            object.revokeIntentId,
            specifiedType: const FullType.nullable(String),
          );
  }

  @override
  Object serialize(
    Serializers serializers,
    UniversityResearchDataGrantView object, {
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
    required UniversityResearchDataGrantViewBuilder result,
    required List<Object?> unhandled,
  }) {
    for (var i = 0; i < serializedList.length; i += 2) {
      final key = serializedList[i] as String;
      final value = serializedList[i + 1];
      switch (key) {
        case r'id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.id = valueDes;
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
        case r'organization_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.organizationId = valueDes;
          break;
        case r'project_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.projectId = valueDes;
          break;
        case r'holder_user_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.holderUserId = valueDes;
          break;
        case r'purpose':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.purpose = valueDes;
          break;
        case r'active':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(bool),
                  )
                  as bool;
          result.active = valueDes;
          break;
        case r'granted_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(String),
                  )
                  as String;
          result.grantedBy = valueDes;
          break;
        case r'granted_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType(DateTime),
                  )
                  as DateTime;
          result.grantedAt = valueDes;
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
        case r'valid_to':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.validTo = valueDes;
          break;
        case r'revoked_at':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(DateTime),
                  )
                  as DateTime?;
          if (valueDes == null) continue;
          result.revokedAt = valueDes;
          break;
        case r'revoked_by':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.revokedBy = valueDes;
          break;
        case r'revoke_intent_id':
          final valueDes =
              serializers.deserialize(
                    value,
                    specifiedType: const FullType.nullable(String),
                  )
                  as String?;
          if (valueDes == null) continue;
          result.revokeIntentId = valueDes;
          break;
        default:
          unhandled.add(key);
          unhandled.add(value);
          break;
      }
    }
  }

  @override
  UniversityResearchDataGrantView deserialize(
    Serializers serializers,
    Object serialized, {
    FullType specifiedType = FullType.unspecified,
  }) {
    final result = UniversityResearchDataGrantViewBuilder();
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
